import { GoogleGenAI, Part } from "@google/genai";

import { type NextRequest, NextResponse } from "next/server"
import type {
  EvaluateResumeRequest,
  EvaluateResumeResponse,
  EvaluationCriterion,
  EvaluateResumeResponseCriterion,
} from "@/lib/types"

// Helper function to convert a File object to a Part object.
async function fileToGenerativePart(file: File) {
  const base64EncodedData = Buffer.from(await file.arrayBuffer()).toString("base64");
  return {
    inlineData: {
      data: base64EncodedData,
      mimeType: file.type,
    },
  };
}

function defaultCriteria(): EvaluationCriterion[] {
  return [
    {
      id: "format_readability",
      label: "Formatting & Readability",
      description:
        "Clean layout, consistent styling, whitespace, scannability, and overall readability (no overly dense blocks).",
      weight: 10,
    },
    {
      id: "structure_sections",
      label: "Structure & Sections",
      description:
        "Clear sections (Summary, Experience, Education, Skills), logical order, and effective section headings.",
      weight: 10,
    },
    {
      id: "achievement_impact",
      label: "Achievement Orientation",
      description:
        "Bullets emphasize outcomes and impact rather than duties; strong verbs; tangible results.",
      weight: 12,
    },
    {
      id: "quantification_metrics",
      label: "Quantification & Metrics",
      description:
        "Use of numbers, KPIs, and measurable results (%, $, time saved, growth, etc.).",
      weight: 10,
    },
    {
      id: "skills_relevance",
      label: "Skills Relevance & Keywords",
      description:
        "Alignment of skills and keywords with target role and job description; avoids buzzword stuffing.",
      weight: 12,
    },
    {
      id: "tailoring",
      label: "Tailoring to Target Role",
      description:
        "Customization to the target title/industry; highlights the most relevant achievements first.",
      weight: 10,
    },
    {
      id: "ats_optimization",
      label: "ATS Optimization",
      description:
        "ATS-friendly structure, simple formatting, use of standard headings, and keyword placement.",
      weight: 8,
    },
    {
      id: "clarity_conciseness",
      label: "Clarity & Conciseness",
      description:
        "Crisp language, avoids redundancy, appropriate length (typically 1–2 pages depending on seniority).",
      weight: 10,
    },
    {
      id: "consistency_grammar",
      label: "Consistency & Grammar",
      description:
        "Tense consistency, punctuation, spacing, capitalization; absence of typos/grammar mistakes.",
      weight: 9,
    },
    {
      id: "professional_brand",
      label: "Professional Branding",
      description:
        "Strong summary, role clarity, coherent narrative, and professional tone supporting the candidate brand.",
      weight: 9,
    },
  ]
}

function normalizeWeights(criteria: EvaluationCriterion[]): EvaluationCriterion[] {
  const total = criteria.reduce((acc, c) => acc + (c.weight || 0), 0) || 1
  return criteria.map((c) => ({ ...c, weight: (c.weight / total) * 100 }))
}

// Try to coerce LLM output into valid JSON robustly
function coerceJson(raw: string): string | null {
  let cleaned = raw.trim()

  // Remove code fences and language tags
  cleaned = cleaned.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim()

  // If content starts directly with a top-level object field, wrap it
  if (!cleaned.startsWith("{") && /"criteria"\s*:/.test(cleaned)) {
    cleaned = `{${cleaned.replace(/^\s*,?\s*/, "")}}`
  }

  // If there are any {...} blocks, grab the largest
  if (!cleaned.startsWith("{")) {
    const first = cleaned.indexOf("{")
    const last = cleaned.lastIndexOf("}")
    if (first !== -1 && last !== -1 && last > first) {
      cleaned = cleaned.slice(first, last + 1)
    }
  }

  // Remove stray trailing commas (common LLM artifact) – minimal, safe pass
  cleaned = cleaned.replace(/,\s*([}\]])/g, "$1")

  try {
    JSON.parse(cleaned)
    return cleaned
  } catch {
    return null
  }
}

export const runtime = "nodejs"

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const formData = await req.formData()
    const resumeFile = formData.get("resumeFile") as File | null
    let resumeText = formData.get("resumeText") as string | null
    const jobDescription = formData.get("jobDescription") as string | undefined
    const targetRole = formData.get("targetRole") as string | undefined
    const seniority = formData.get("seniority") as "junior" | "mid" | "senior" | "lead" | undefined

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json({ error: "Google API key not configured" }, { status: 500 })
    }

    const genAI = new GoogleGenAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY || "" });

    const parts: Part[] = [];

    if (resumeFile) {
        parts.push(await fileToGenerativePart(resumeFile));
    } else if (resumeText) {
        parts.push({ text: `Here is the resume text to evaluate:\n\n"""\n${resumeText}\n"""` });
    } else {
      return NextResponse.json({ error: "No resume provided." }, { status: 400 })
    }

    const body: EvaluateResumeRequest = {
      resumeText: resumeFile ? "File attached" : resumeText || "",
      jobDescription,
      targetRole,
      seniority,
    }

    const criteria = normalizeWeights(body.criteria && body.criteria.length > 0 ? body.criteria : defaultCriteria())

    const systemPrompt = `You are an experienced resume reviewer, recruiter, and career coach. Evaluate resumes constructively and objectively.
- Be concise, specific, and supportive. Provide actionable suggestions, not generic advice.
- Consider the candidate's seniority and target role when relevant.
- Avoid bias or personal data speculation. Do not invent facts.
- If a PDF is provided, analyze its content and layout. If text is provided, analyze the text.
Return ONLY strict JSON per the schema without any code fences, no markdown, no commentary, no trailing commas.`

    const criteriaSpec = criteria
      .map(
        (c) => `{
  id: "${c.id}",
  label: "${c.label}",
  description: "${c.description}",
  weight: ${Number(c.weight.toFixed(4))}
}`
      )
      .join(",\n")

    const promptText = `Evaluate the provided resume against the following criteria.

INPUTS:
${body.jobDescription ? `- Job Description:\n"""\n${body.jobDescription}\n"""` : ""}
${body.targetRole ? `- Target Role: ${body.targetRole}` : ""}
${body.seniority ? `- Seniority: ${body.seniority}` : ""}

CRITERIA (weights are percentages and may not sum exactly to 100 due to rounding; use them as relative importance):
[
${criteriaSpec}
]

SCORING:
- For each criterion, assign a score from 0 to 10 (0=poor, 10=excellent).
- Provide feedback with: what works, what to improve, and one concrete example rewrite or suggestion when applicable.
- Keep tone constructive and professional.

OUTPUT JSON SCHEMA (return exactly this shape, no markdown or code fences):
{
  "criteria": [
    { "id": string, "label": string, "score": number, "feedback": string }
  ],
  "strengths": string[],
  "improvements": string[],
  "quickWins": string[],
  "atsTips": string[],
  "summary": string
}
`
    parts.push({ text: promptText })

    const result = await genAI.models.generateContent({
        model: "gemini-2.5-flash",
        contents: parts
    }); 
    const rawText = result.text ?? "";

    // Try to coerce JSON
    let jsonString = coerceJson(rawText)

    if (!jsonString) {
      // As a last attempt, try to find an object-looking substring
      const match = rawText.match(/\{[\s\S]*\}\s*$/)
      if (match) {
        jsonString = coerceJson(match[0])
      }
    }

    if (!jsonString) {
      return NextResponse.json(
        { error: "Failed to parse model output as JSON.", raw: rawText },
        { status: 502 }
      )
    }

    let parsed: {
      criteria: EvaluateResumeResponseCriterion[]
      strengths: string[]
      improvements: string[]
      quickWins: string[]
      atsTips: string[]
      summary: string
    }

    parsed = JSON.parse(jsonString)

    // Compute overall score using weights
    const weightMap = new Map(criteria.map((c) => [c.id, c.weight]))
    const totalWeighted = (parsed.criteria || []).reduce((acc, c) => {
      const w = weightMap.get(c.id) ?? 0
      const clamped = Math.max(0, Math.min(10, Number(c.score)))
      return acc + (clamped / 10) * w
    }, 0)

    const response: EvaluateResumeResponse = {
      overallScore: Math.round(totalWeighted),
      criteria: (parsed.criteria || []).map((c) => ({
        id: c.id,
        label: c.label,
        score: Math.max(0, Math.min(10, Number(c.score))),
        feedback: c.feedback,
      })),
      strengths: parsed.strengths?.slice(0, 8) || [],
      improvements: parsed.improvements?.slice(0, 8) || [],
      quickWins: parsed.quickWins?.slice(0, 8) || [],
      atsTips: parsed.atsTips?.slice(0, 8) || [],
      summary: parsed.summary || "",
      raw: process.env.NODE_ENV !== "production" ? jsonString : undefined,
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error("Evaluation error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    )
  }
}
