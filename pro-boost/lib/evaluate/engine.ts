import { z, toJSONSchema } from "zod/v4"
import { EVALUATION_MODEL, chatWithLogging } from "@/lib/together-client"
import type {
  EnhancedEvaluateResumeResponse,
  EvaluationCriterion,
  EvaluateResumeRequest,
} from "@/lib/types"
import { EvaluationError } from "@/lib/errors"
import { logError, logWarn, logInfo } from "@/lib/logger"

export function defaultCriteria(): EvaluationCriterion[] {
  return [
    { id: "format_readability", label: "Formatting & Readability", description: "Clean layout, consistent styling, whitespace, scannability, and overall readability (no overly dense blocks).", weight: 10 },
    { id: "structure_sections", label: "Structure & Sections", description: "Clear sections (Summary, Experience, Education, Skills), logical order, and effective section headings.", weight: 10 },
    { id: "achievement_impact", label: "Achievement Orientation", description: "Bullets emphasize outcomes and impact rather than duties; strong verbs; tangible results.", weight: 12 },
    { id: "quantification_metrics", label: "Quantification & Metrics", description: "Use of numbers, KPIs, and measurable results (%, $, time saved, growth, etc.).", weight: 10 },
    { id: "skills_relevance", label: "Skills Relevance & Keywords", description: "Alignment of skills and keywords with target role and job description; avoids buzzword stuffing.", weight: 12 },
    { id: "tailoring", label: "Tailoring to Target Role", description: "Customization to the target title/industry; highlights the most relevant achievements first.", weight: 10 },
    { id: "ats_optimization", label: "ATS Optimization", description: "ATS-friendly structure, simple formatting, use of standard headings, and keyword placement.", weight: 8 },
    { id: "clarity_conciseness", label: "Clarity & Conciseness", description: "Crisp language, avoids redundancy, fits on a single A4 page. Content must be dense but readable — no wasted space. Only 15+ year executives may justify a second page.", weight: 10 },
    { id: "consistency_grammar", label: "Consistency & Grammar", description: "Tense consistency, punctuation, spacing, capitalization; absence of typos/grammar mistakes.", weight: 9 },
    { id: "professional_brand", label: "Professional Branding", description: "Strong summary, role clarity, coherent narrative, and professional tone supporting the candidate brand.", weight: 9 },
  ]
}

export function normalizeWeights(criteria: EvaluationCriterion[]): EvaluationCriterion[] {
  const total = criteria.reduce((acc, criterion) => acc + (criterion.weight || 0), 0) || 1
  return criteria.map((criterion) => ({ ...criterion, weight: (criterion.weight / total) * 100 }))
}

// --- Zod schema for structured JSON output ---

const SubDimensionSchema = z.object({
  id: z.string(),
  label: z.string(),
  score: z.number().min(0).max(10),
  feedback: z.string(),
})

const CriterionSchema = z.object({
  id: z.string(),
  label: z.string(),
  subDimensions: z.array(SubDimensionSchema),
  score: z.number().min(0).max(10),
  feedback: z.string(),
  priority: z.enum(["high", "medium", "low"]),
})

const KeywordMatchSchema = z.object({
  matched: z.array(z.string()),
  missing: z.array(z.string()),
})

const RoadmapActionSchema = z.object({
  phase: z.enum(["immediate", "short-term", "long-term"]),
  action: z.string(),
  impact: z.enum(["high", "medium", "low"]),
  estimatedTime: z.string(),
})

const ExperienceEntrySchema = z.object({
  company: z.string().optional(),
  role: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  isCurrent: z.boolean().optional(),
  description: z.string().optional(),
})

const EducationEntrySchema = z.object({
  school: z.string().optional(),
  degree: z.string().optional(),
  field: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  gpa: z.string().optional(),
})

const ExtractedDataSchema = z.object({
  fullName: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  linkedin: z.string().optional(),
  website: z.string().optional(),
  jobTitle: z.string().optional(),
  company: z.string().optional(),
  department: z.string().optional(),
  professionalSummary: z.string().optional(),
  experience: z.array(ExperienceEntrySchema),
  education: z.array(EducationEntrySchema),
  skills: z.array(z.string()),
})

const EvaluationResponseSchema = z.object({
  criteria: z.array(CriterionSchema),
  readinessLevel: z.enum(["not-ready", "needs-work", "good", "excellent"]),
  atsScore: z.number().min(0).max(100),
  keywordMatch: KeywordMatchSchema,
  roleAlignment: z.number().min(0).max(100).optional(),
  improvementRoadmap: z.array(RoadmapActionSchema),
  competitiveAdvantage: z.array(z.string()),
  redFlags: z.array(z.string()),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  quickWins: z.array(z.string()),
  atsTips: z.array(z.string()),
  summary: z.string(),
  extractedData: ExtractedDataSchema,
})

const evaluationJsonSchema = toJSONSchema(EvaluationResponseSchema)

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

  logInfo("[evaluate-engine]", "AI evaluation starting", { textLength: input.resumeText.length, hasJobDescription: !!input.jobDescription, hasTargetRole: !!input.targetRole })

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
- For clarity_conciseness, one sub-dimension MUST assess page fit: score 10 if single-page with good density, 7 if tight but fits, 4 if slightly overflows, 0 if clearly multi-page.

ADDITIONAL ANALYSIS:
- readinessLevel: "not-ready" (score < 50 or critical ATS issues), "needs-work" (50-69), "good" (70-84), "excellent" (85+)
- atsScore: Score ATS compatibility (0-100) using this rubric:
  - Parsing Fidelity (35 pts): Can ATS extract all fields? Standard section headings ("Professional Summary", "Experience", "Education", "Skills")? Single-column layout? No tables for layout? No graphics/SVG/images?
  - Keyword Match (30 pts): Does resume contain job description keywords? Keywords in summary (2+), skills section (3+), and experience bullets (3+ different keywords)?
  - Formatting (20 pts): Standard fonts (Arial, Helvetica, Georgia, Times New Roman)? Consistent date format ("Month YYYY - Month YYYY" or "Present")? No special characters? Plain bullet points?
  - Contact & Structure (15 pts): Name, email, phone, location present? Sections in standard order? No multi-column layouts?
  Score each component 0-100, then weighted average. Deduct 10 pts for each: tables used for layout, non-standard section headings, missing contact fields, multi-column layout, graphics/SVG.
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
- experience: Array of work experiences with company name, role/title, start date, end date (null if current), isCurrent flag, and description
- education: Array of education entries with school name, degree, field of study, start date, end date, and GPA
- skills: Array of technical and professional skills
`

  const SYSTEM_PROMPT = `You are an expert resume evaluator and career coach. You analyze resumes with precision and consistency, scoring them against defined criteria. You always respond with valid JSON matching the requested schema exactly. You are objective and evidence-based — your scores reflect what is actually present in the resume, not what could be there. You provide specific, actionable feedback with concrete examples. When scoring, you consider the seniority level and target role context to set appropriate expectations.`

  const result = await chatWithLogging(
    {
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `Here is the resume text to evaluate:\n\n"""\n${input.resumeText}\n"""\n\n${promptText}` },
      ],
      temperature: 0.7,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "resume_evaluation",
          schema: evaluationJsonSchema,
        },
      },
    },
    { model: EVALUATION_MODEL, maxTokens: 16384 },
  )

  const choice = (result as any).choices[0]
  const rawText = choice?.message?.content || ""
  const finishReason = choice?.finish_reason

  if (!rawText) {
    throw new EvaluationError("AI returned empty response")
  }

  if (finishReason === "length") {
    logWarn("[evaluate-engine]", "AI output truncated (finish_reason=length)", {
      usage: result.usage,
      outputLength: rawText.length,
    })
    throw new EvaluationError("AI output was truncated — response too large for token limit")
  }

  // JSON mode guarantees valid JSON, but parse to verify schema shape
  let parsed: z.infer<typeof EvaluationResponseSchema>
  try {
    parsed = EvaluationResponseSchema.parse(JSON.parse(rawText))
  } catch (parseError) {
    logError("[evaluate-engine]", "JSON mode produced invalid output", parseError)
    throw new EvaluationError(
      `AI response schema validation failed: ${parseError instanceof Error ? parseError.message : "unknown error"}`
    )
  }

  // Compute weighted overall score from criteria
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
    raw: process.env.NODE_ENV !== "production" ? rawText : undefined,
  }

  logInfo("[evaluate-engine]", "AI evaluation complete", { overallScore: response.overallScore, readinessLevel: response.readinessLevel, criteriaCount: response.criteria.length, finishReason })

  return { response, rawText, jsonString: rawText }
}
