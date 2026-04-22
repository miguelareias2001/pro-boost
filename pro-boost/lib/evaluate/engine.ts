import { together, EVALUATION_MODEL, REASONING_DISABLED, chatWithLogging } from "@/lib/together-client"
import type {
  EnhancedEvaluateResumeResponse,
  EvaluationCriterion,
  EvaluateResumeRequest,
} from "@/lib/types"

export function defaultCriteria(): EvaluationCriterion[] {
  return [
    { id: "format_readability", label: "Formatting & Readability", description: "Clean layout, consistent styling, whitespace, scannability, and overall readability (no overly dense blocks).", weight: 10 },
    { id: "structure_sections", label: "Structure & Sections", description: "Clear sections (Summary, Experience, Education, Skills), logical order, and effective section headings.", weight: 10 },
    { id: "achievement_impact", label: "Achievement Orientation", description: "Bullets emphasize outcomes and impact rather than duties; strong verbs; tangible results.", weight: 12 },
    { id: "quantification_metrics", label: "Quantification & Metrics", description: "Use of numbers, KPIs, and measurable results (%, $, time saved, growth, etc.).", weight: 10 },
    { id: "skills_relevance", label: "Skills Relevance & Keywords", description: "Alignment of skills and keywords with target role and job description; avoids buzzword stuffing.", weight: 12 },
    { id: "tailoring", label: "Tailoring to Target Role", description: "Customization to the target title/industry; highlights the most relevant achievements first.", weight: 10 },
    { id: "ats_optimization", label: "ATS Optimization", description: "ATS-friendly structure, simple formatting, use of standard headings, and keyword placement.", weight: 8 },
    { id: "clarity_conciseness", label: "Clarity & Conciseness", description: "Crisp language, avoids redundancy, appropriate length (typically 1–2 pages depending on seniority).", weight: 10 },
    { id: "consistency_grammar", label: "Consistency & Grammar", description: "Tense consistency, punctuation, spacing, capitalization; absence of typos/grammar mistakes.", weight: 9 },
    { id: "professional_brand", label: "Professional Branding", description: "Strong summary, role clarity, coherent narrative, and professional tone supporting the candidate brand.", weight: 9 },
  ]
}

export function normalizeWeights(criteria: EvaluationCriterion[]): EvaluationCriterion[] {
  const total = criteria.reduce((acc, criterion) => acc + (criterion.weight || 0), 0) || 1
  return criteria.map((criterion) => ({ ...criterion, weight: (criterion.weight / total) * 100 }))
}

export function coerceJson(raw: string): string | null {
  let cleaned = raw.trim()
  cleaned = cleaned.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim()

  if (!cleaned.startsWith("{") && /"criteria"\s*:/.test(cleaned)) {
    cleaned = `{${cleaned.replace(/^\s*,?\s*/, "")}}`
  }

  if (!cleaned.startsWith("{")) {
    const first = cleaned.indexOf("{")
    const last = cleaned.lastIndexOf("}")
    if (first !== -1 && last !== -1 && last > first) {
      cleaned = cleaned.slice(first, last + 1)
    }
  }

  cleaned = cleaned.replace(/:\s*undefined\b/g, ": null")
  cleaned = cleaned.replace(/\bundefined\b/g, "null")
  cleaned = cleaned.replace(
    /:\s*'((?:[^'\\]|\\.)*)'(?=\s*[,}\]])/g,
    (_match, inner) => ': "' + inner.replace(/"/g, '\\"').replace(/\\'/g, "'") + '"'
  )
  cleaned = cleaned.replace(/,\s*([}\]])/g, "$1")

  try {
    JSON.parse(cleaned)
    return cleaned
  } catch {
    return null
  }
}

export interface EvaluationTextInput {
  resumeText: string
  jobDescription?: string
  targetRole?: string
  seniority?: EvaluateResumeRequest["seniority"]
  criteria?: EvaluationCriterion[]
}

export interface EvaluationTextResult {
  response: EnhancedEvaluateResumeResponse
  rawText: string
  jsonString: string
}

export async function evaluateResumeText(input: EvaluationTextInput): Promise<EvaluationTextResult> {
  const criteria = normalizeWeights(input.criteria && input.criteria.length > 0 ? input.criteria : defaultCriteria())

  const criteriaSpec = criteria
    .map(
      (criterion) => `{
  id: "${criterion.id}",
  label: "${criterion.label}",
  description: "${criterion.description}",
  weight: ${Number(criterion.weight.toFixed(4))}
}`
    )
    .join(",\n")

  const promptText = `Evaluate the provided resume against the following criteria.

INPUTS:
${input.jobDescription ? `- Job Description:\n"""\n${input.jobDescription}\n"""` : ""}
${input.targetRole ? `- Target Role: ${input.targetRole}` : ""}
${input.seniority ? `- Seniority: ${input.seniority}` : ""}

CRITERIA (weights are percentages and may not sum exactly to 100 due to rounding; use them as relative importance):
[
${criteriaSpec}
]

SCORING:
- For each criterion, provide 2-3 sub-dimensions with individual scores (0-10) and specific feedback.
- Calculate the overall criterion score as the average of sub-dimension scores.
- Assign priority: "high" if score < 6 and weight >= 10, "medium" if score < 7, "low" otherwise.
- Include one concrete example rewrite or suggestion in feedback when applicable.

ADDITIONAL ANALYSIS:
- readinessLevel: "not-ready" (score < 50 or critical ATS issues), "needs-work" (50-69), "good" (70-84), "excellent" (85+)
- atsScore: Separate ATS compatibility score (0-100) based on formatting, keywords, structure
- keywordMatch: Extract key skills/keywords from job description or target role; list which are present and missing in resume
- roleAlignment: If job description provided, score how well resume aligns (0-100); otherwise omit
- improvementRoadmap: Create 6-8 prioritized actions with phase ("immediate"/"short-term"/"long-term"), impact level, and time estimate
- competitiveAdvantage: 3-5 specific things that make this candidate stand out
- redFlags: 2-4 critical issues that could cause rejection (e.g., employment gaps, typos, concerning patterns)

STRUCTURED DATA EXTRACTION:
Extract the following information from the resume to enable document generation:
- fullName: Candidate's full name
- email: Email address
- phone: Phone number
- address: Physical address (if available)
- linkedin: LinkedIn profile URL or username
- website: Personal website or portfolio URL
- jobTitle: Current/most recent job title
- company: Current/most recent company
- department: Department or division (if available)
- professionalSummary: Professional summary or objective statement
- experience: Array of work experiences with company name, role/title, start date (MM/YYYY or YYYY format), end date (or null if current), isCurrent flag, and description
- education: Array of education entries with school name, degree, field of study, start date, end date, and GPA (if available)
- skills: Array of technical and professional skills

OUTPUT JSON SCHEMA (return exactly this shape, no markdown or code fences):
{
  "criteria": [
    {
      "id": string,
      "label": string,
      "subDimensions": [
        { "id": string, "label": string, "score": number (0-10), "feedback": string }
      ],
      "score": number (0-10),
      "feedback": string,
      "priority": "high" | "medium" | "low"
    }
  ],
  "readinessLevel": "not-ready" | "needs-work" | "good" | "excellent",
  "atsScore": number (0-100),
  "keywordMatch": { "matched": string[], "missing": string[] },
  ${input.jobDescription ? `"roleAlignment": number (0-100),` : ""}
  "improvementRoadmap": [
    { "phase": "immediate" | "short-term" | "long-term", "action": string, "impact": "high" | "medium" | "low", "estimatedTime": string }
  ],
  "competitiveAdvantage": string[],
  "redFlags": string[],
  "strengths": string[],
  "improvements": string[],
  "quickWins": string[],
  "atsTips": string[],
  "summary": string,
  "extractedData": {
    "fullName": string | undefined,
    "email": string | undefined,
    "phone": string | undefined,
    "address": string | undefined,
    "linkedin": string | undefined,
    "website": string | undefined,
    "jobTitle": string | undefined,
    "company": string | undefined,
    "department": string | undefined,
    "professionalSummary": string | undefined,
    "experience": [
      { "company": string, "role": string, "startDate": string, "endDate": string | null, "isCurrent": boolean, "description": string }
    ],
    "education": [
      { "school": string, "degree": string, "field": string, "startDate": string, "endDate": string, "gpa": string | undefined }
    ],
    "skills": string[]
  }
}
`

  const result = await chatWithLogging(
    {
      messages: [{ role: "user", content: `Here is the resume text to evaluate:\n\n"""\n${input.resumeText}\n"""\n\n${promptText}` }],
      temperature: 0.7,
      ...REASONING_DISABLED,
    },
    { model: EVALUATION_MODEL, maxTokens: 8192 },
  )

  const rawText = (result as any).choices[0]?.message?.content || (result as any).choices[0]?.message?.reasoning || ""
  let jsonString = coerceJson(rawText)

  if (!jsonString) {
    const match = rawText.match(/\{[\s\S]*\}\s*$/)
    if (match) {
      jsonString = coerceJson(match[0])
    }
  }

  if (!jsonString) {
    throw new Error("Failed to process evaluation results")
  }

  const parsed: EnhancedEvaluateResumeResponse = JSON.parse(jsonString)
  const weightMap = new Map(criteria.map((criterion) => [criterion.id, criterion.weight]))
  const totalWeighted = (parsed.criteria || []).reduce((acc, criterion) => {
    const weight = weightMap.get(criterion.id) ?? 0
    const clamped = Math.max(0, Math.min(10, Number(criterion.score)))
    return acc + (clamped / 10) * weight
  }, 0)

  const response: EnhancedEvaluateResumeResponse = {
    overallScore: Math.round(totalWeighted),
    criteria: (parsed.criteria || []).map((criterion) => ({
      id: criterion.id,
      label: criterion.label,
      subDimensions: (criterion.subDimensions || []).map((subDimension) => ({
        id: subDimension.id,
        label: subDimension.label,
        score: Math.max(0, Math.min(10, Number(subDimension.score))),
        feedback: subDimension.feedback,
      })),
      score: Math.max(0, Math.min(10, Number(criterion.score))),
      feedback: criterion.feedback,
      priority: criterion.priority || "medium",
    })),
    readinessLevel: parsed.readinessLevel || "needs-work",
    atsScore: Math.max(0, Math.min(100, Number(parsed.atsScore || totalWeighted))),
    keywordMatch: {
      matched: (parsed.keywordMatch?.matched || []).slice(0, 10),
      missing: (parsed.keywordMatch?.missing || []).slice(0, 10),
    },
    roleAlignment: parsed.roleAlignment ? Math.round(Math.max(0, Math.min(100, Number(parsed.roleAlignment)))) : undefined,
    improvementRoadmap: (parsed.improvementRoadmap || []).slice(0, 8),
    competitiveAdvantage: (parsed.competitiveAdvantage || []).slice(0, 5),
    redFlags: (parsed.redFlags || []).slice(0, 5),
    strengths: parsed.strengths?.slice(0, 8) || [],
    improvements: parsed.improvements?.slice(0, 8) || [],
    quickWins: parsed.quickWins?.slice(0, 8) || [],
    atsTips: parsed.atsTips?.slice(0, 8) || [],
    summary: parsed.summary || "",
    extractedData: parsed.extractedData,
    sourceResumeText: input.resumeText,
    raw: process.env.NODE_ENV !== "production" ? jsonString : undefined,
  }

  return { response, rawText, jsonString }
}
