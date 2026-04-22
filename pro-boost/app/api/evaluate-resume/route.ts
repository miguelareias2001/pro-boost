import Together from "together-ai";
import { together, EVALUATION_MODEL, REASONING_DISABLED, chatWithLogging } from "@/lib/together-client";
import { extractTextFromFile } from "@/lib/extract-text";
import { verifyCreditToken, useCredit, getReplacementCreditToken, type CreditPayload } from "@/lib/credits"
import { setCreditCookie, getCreditCookie, clearCreditCookie } from "@/lib/credit-cookie"
import { backupCreditUsage } from "@/lib/stripe-credits"
import { handleApiError, PaymentError } from "@/lib/errors"
import { logError, logWarn, logInfo } from "@/lib/logger"

import { type NextRequest, NextResponse } from "next/server"
import type {
  EvaluateResumeRequest,
  EnhancedEvaluateResumeResponse,
  EvaluationCriterion,
} from "@/lib/types"
import { validateCsrfRequest } from "@/lib/csrf-middleware"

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

  // Fix bare `undefined` → null (Qwen3.5 outputs JS undefined instead of null)
  cleaned = cleaned.replace(/:\s*undefined\b/g, ": null")
  cleaned = cleaned.replace(/\bundefined\b/g, "null")

  // Fix single-quoted string values → double-quoted (Qwen3.5 uses single quotes when value contains double quotes)
  cleaned = cleaned.replace(
    /:\s*'((?:[^'\\]|\\.)*)'(?=\s*[,}\]])/g,
    (_match, inner) => ': "' + inner.replace(/"/g, '\\"').replace(/\\'/g, "'") + '"'
  )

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
export const maxDuration = 300 // 5 minutes for Vercel/serverless

export async function POST(req: NextRequest): Promise<NextResponse> {
  let creditToken: string | undefined
  try {
    // CSRF validation (was previously in Edge middleware)
    const csrfResult = validateCsrfRequest(req)
    if (!csrfResult.valid) {
      return NextResponse.json({ error: csrfResult.error }, { status: 403 })
    }

    // --- Credit verification ---
    // Read token from HttpOnly cookie (preferred) or Authorization header (fallback for migration)
    creditToken = getCreditCookie(req) ?? (() => {
      const authHeader = req.headers.get("Authorization")
      return authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : undefined
    })()

    if (!creditToken) {
      const response = NextResponse.json({ error: "Credit token required. Please purchase credits to continue." }, { status: 401 })
      clearCreditCookie(response)
      return response
    }
    let creditPayload: CreditPayload
    try {
      creditPayload = await verifyCreditToken(creditToken)
    } catch {
      const response = NextResponse.json({ error: "Invalid or expired credit token. Please recover your credits." }, { status: 401 })
      clearCreditCookie(response)
      return response
    }
    if (creditPayload.creditsUsed >= creditPayload.creditsTotal) {
      return NextResponse.json({ error: "No credits remaining. Please purchase a new credit pack." }, { status: 402 })
    }

    // --- Credit will be consumed AFTER successful AI work (lines moved below) ---

    const formData = await req.formData()
    const resumeFile = formData.get("resumeFile") as File | null
    const resumeText = formData.get("resumeText") as string | null
    const jobDescription = formData.get("jobDescription") as string | undefined
    const targetRole = formData.get("targetRole") as string | undefined
    const seniority = formData.get("seniority") as "junior" | "mid" | "senior" | "lead" | undefined

    if (!process.env.TOGETHER_API_KEY) {
      return NextResponse.json({ error: "Together AI API key not configured" }, { status: 500 })
    }

    const messages: Together.Chat.CompletionCreateParams["messages"] = []
    let sourceResumeText: string | undefined

    if (resumeFile) {
      const extractedText = await extractTextFromFile(resumeFile)
      if (!extractedText || extractedText.length < 10) {
        return NextResponse.json(
          { error: "Could not extract text from the uploaded file. The file may be image-based or scanned. Please paste your resume text instead." },
          { status: 422 }
        )
      }
      sourceResumeText = extractedText
      messages.push({
        role: "user",
        content: `Here is the resume text to evaluate:\n\n"""\n${extractedText}\n"""`
      })
    } else if (resumeText) {
      sourceResumeText = resumeText
      messages.push({
        role: "user",
        content: `Here is the resume text to evaluate:\n\n"""\n${resumeText}\n"""`
      })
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
  ${body.jobDescription ? `"roleAlignment": number (0-100),` : ""}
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
    messages.push({ role: "user", content: promptText })

    const result = await chatWithLogging(
      {
        messages,
        temperature: 0.7,
        ...REASONING_DISABLED,
      },
      { model: EVALUATION_MODEL, maxTokens: 8192 },
    )
    // Qwen3.5 thinking models may put output in `reasoning` instead of `content`
    const rawText = (result as any).choices[0]?.message?.content
      || (result as any).choices[0]?.message?.reasoning
      || ""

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
      const errResponse = NextResponse.json(
        {
          error: "Failed to process evaluation results",
          raw: process.env.NODE_ENV !== "production" ? rawText : undefined,
          creditToken,
        },
        { status: 502 }
      )
      // Credit was not consumed — keep cookie as-is
      return errResponse
    }

    // --- Parse AI response BEFORE consuming credit ---
    const parsed: EnhancedEvaluateResumeResponse = JSON.parse(jsonString)

    // Compute overall score using weights
    const weightMap = new Map(criteria.map((c) => [c.id, c.weight]))
    const totalWeighted = (parsed.criteria || []).reduce((acc, c) => {
      const w = weightMap.get(c.id) ?? 0
      const clamped = Math.max(0, Math.min(10, Number(c.score)))
      return acc + (clamped / 10) * w
    }, 0)

    const response: EnhancedEvaluateResumeResponse = {
      overallScore: Math.round(totalWeighted),
      criteria: (parsed.criteria || []).map((c) => ({
        id: c.id,
        label: c.label,
        subDimensions: (c.subDimensions || []).map((s) => ({
          id: s.id,
          label: s.label,
          score: Math.max(0, Math.min(10, Number(s.score))),
          feedback: s.feedback,
        })),
        score: Math.max(0, Math.min(10, Number(c.score))),
        feedback: c.feedback,
        priority: c.priority || "medium",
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
      targetRole: body.targetRole,
      seniority: body.seniority,
      jobDescription: body.jobDescription,
      sourceResumeText,
      raw: process.env.NODE_ENV !== "production" ? jsonString : undefined,
    }

    // --- Consume credit AFTER AI work + parsing succeed ---
    let newToken: string = creditToken
    try {
      const creditResult = await useCredit(creditToken)
      newToken = creditResult.newToken

      // Await Stripe backup so metadata is authoritative before response.
      // Uses resolvedCreditsUsed from useCredit() (Stripe cross-checked) to prevent stale writes.
      try {
        const newPayload = await verifyCreditToken(newToken)
        const backupResult = await backupCreditUsage(
          creditPayload.purchaseId,
          creditResult.resolvedCreditsUsed + 1,
          creditPayload.packId,
          creditPayload.creditsTotal,
          creditPayload.email,
          newPayload.jti,
        )
        if (!backupResult.ok) {
          logWarn("[evaluate]", `Stripe backup skipped for PI ${creditPayload.purchaseId}`)
        }
      } catch (backupError) {
        // Stripe backup failed — credit WAS consumed, but backup didn't persist.
        // Log prominently for manual reconciliation; still return the evaluation.
        if (backupError instanceof PaymentError) {
          logError(
            "[evaluate]",
            `Stripe backup failed for PI ${creditPayload.purchaseId}. Manual reconciliation may be needed.`,
            backupError
          )
        } else {
          logError("[evaluate]", "Unexpected error during backup:", backupError)
        }
        // Intentionally continue — the credit was consumed (newToken is valid),
        // only the Stripe metadata backup failed.
      }
    } catch (creditError) {
      // Credit consumption failed (e.g., race condition with concurrent request)
      // The evaluation succeeded — try to recover the replacement token from the winner
      logError("[evaluate]", "Credit consumption failed after successful evaluation:", creditError)
      const replacement = await getReplacementCreditToken(creditToken)
      if (replacement) {
        // A concurrent request won — use its already-consumed token
        newToken = replacement
        logInfo("[evaluate]", "Recovered replacement token from concurrent request")
      } else {
        // No replacement found — this is a genuine failure, don't return evaluation
        // The credit was not consumed, so the user can retry freely
        const conflictResponse = NextResponse.json(
          {
            error: "Your evaluation was processed but credit could not be confirmed. Please try again — your credit has not been consumed.",
            creditToken,
          },
          { status: 409 }
        )
        return conflictResponse
      }
    }

    // Attach the credit token (always the consumed version — new or recovered replacement)
    ;(response as any).creditToken = newToken

    const nextResponse = NextResponse.json(response)
    setCreditCookie(nextResponse, newToken)
    return nextResponse
  } catch (error) {
    return handleApiError(error, "Resume evaluation")
  }
}
