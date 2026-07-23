import { type NextRequest, NextResponse } from "next/server"
import type { GenerateDocumentRequest } from "@/lib/types"
import { verifyCreditToken } from "@/lib/credits"
import { getStripeCreditsUsed } from "@/lib/stripe-credits"
import { handleApiError } from "@/lib/errors"
import { clearCreditCookie } from "@/lib/credit-cookie"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { runResumeImprovementWorkflow } from "@/lib/workflow/resume-workflow"
import { logInfo, logWarn } from "@/lib/logger"
import { extractCreditToken, checkRateLimit, RATE_LIMITS } from "@/lib/request-utils"

export const runtime = "nodejs"
export const maxDuration = 300 // 5 minutes for serverless functions

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    // CSRF validation (was previously in Edge middleware)
    const csrfResult = validateCsrfRequest(req)
    if (!csrfResult.valid) {
      return NextResponse.json({ error: csrfResult.error }, { status: 403 })
    }

    // --- Credit verification (credit already consumed at evaluation time) ---
    const creditToken = extractCreditToken(req)

    if (!creditToken) {
      logWarn("[generate]", "No credit token provided")
      const response = NextResponse.json({ error: "Credit token required." }, { status: 401 })
      clearCreditCookie(req, response)
      return response
    }
    let creditPayload
    try {
      creditPayload = await verifyCreditToken(creditToken)
      // Token is valid — user has an active credit session
    } catch {
      logWarn("[generate]", "Invalid or expired credit token")
      const response = NextResponse.json({ error: "Invalid or expired credit token." }, { status: 401 })
      clearCreditCookie(req, response)
      return response
    }
    // Guard: at least one credit must have been consumed (proves evaluation was done)
    if (creditPayload.creditsUsed === 0) {
      logWarn("[generate]", "No credits used — evaluation not done", { purchaseId: creditPayload.purchaseId })
      return NextResponse.json(
        { error: "No evaluation found. Please evaluate a resume first before generating documents." },
        { status: 403 }
      )
    }

    // Stripe cross-check: verify evaluation was actually consumed (prevents JWT replay)
    const stripeCreditsUsed = await getStripeCreditsUsed(creditPayload.purchaseId)
    if (stripeCreditsUsed !== null && (!Number.isFinite(stripeCreditsUsed) || stripeCreditsUsed <= 0)) {
      logWarn("[generate]", "Stripe cross-check failed — no evaluation consumed", { purchaseId: creditPayload.purchaseId, stripeCreditsUsed })
      return NextResponse.json(
        { error: "No evaluation found. Please evaluate a resume first before generating documents." },
        { status: 403 }
      )
    }
    if (stripeCreditsUsed === null) {
      logWarn("[generate]", "Stripe unavailable — skipping cross-check (JWT-only trust)", { purchaseId: creditPayload.purchaseId })
    }
    // --- End credit verification ---

    // Generation isn't credit-gated per-call — rate-limit by purchaseId so a single
    // valid session can't trigger unbounded AI + PDF-adjacent work.
    const rateLimitResponse = await checkRateLimit(
      `generate:${creditPayload.purchaseId}`,
      RATE_LIMITS.generate.max,
      RATE_LIMITS.generate.windowMs,
      "Too many generation requests.",
    )
    if (rateLimitResponse) {
      logWarn("[generate]", "Rate limited", { purchaseId: creditPayload.purchaseId })
      return rateLimitResponse
    }

    const { formData, evaluationContext, improvedContent }: GenerateDocumentRequest & { evaluationContext?: import("@/lib/evaluate/summary").EvaluationSummary } = await req.json()

    // The JD anchors all tailoring (spec §2) — refuse to generate without it.
    // Summaries created before the JD became mandatory may lack it; those users
    // must re-evaluate against a job posting.
    if (!evaluationContext?.jobDescription?.trim() || !evaluationContext.sourceResumeText?.trim()) {
      return NextResponse.json(
        {
          error:
            "A job description is required to generate a tailored resume. Please evaluate your resume against a job posting first.",
        },
        { status: 400 },
      )
    }

    // Extract language from evaluation context (detected during resume evaluation)
    const language = evaluationContext.detectedLanguage || "en"

    // Validate required environment variable
    if (!process.env.LLMBASE_API_KEY) {
      return NextResponse.json({ error: "LLMBase API key not configured" }, { status: 500 })
    }

    logInfo("[generate]", "Document generation requested", { hasEvaluationContext: !!evaluationContext })

    // One path for every evaluated resume. There used to be two — a fast path for scores ≥75
    // and an iterative workflow below it — but both now run the same improve → render steps,
    // and the score-based fork only decided how many times to repeat them. With rendering
    // deterministic, repeating changes nothing worth the extra calls.
    try {
      // Sent by the /form review step (already gap-filled there). When present the
      // workflow skips the improve call — generation is deterministic render + rescore.
      // Normalized through the same Zod schema as LLM output: a hand-crafted malformed
      // shape degrades to safe defaults instead of throwing a 500 mid-render.
      let normalizedImprovedContent
      if (improvedContent !== undefined) {
        if (JSON.stringify(improvedContent).length > 60_000) {
          return NextResponse.json({ error: "Improved content too large." }, { status: 413 })
        }
        const { normalizeImprovedContent } = await import("@/lib/workflow/content-improver")
        normalizedImprovedContent = normalizeImprovedContent(improvedContent, formData)
      }

      const workflowResult = await runResumeImprovementWorkflow({
        formData,
        evaluationContext,
        language,
        preferredStyle: formData.preferredStyle,
        improvedContent: normalizedImprovedContent,
      })

      logInfo("[generate]", "Generation complete", {
        initialScore: evaluationContext.overallScore ?? 0,
        finalScore: workflowResult.finalEvaluation.overallScore,
      })
      return NextResponse.json(workflowResult, { headers: { "X-AI-Generated": "true" } })
    } catch (workflowError) {
      return handleApiError(workflowError, "Resume generation")
    }
  } catch (error) {
    return handleApiError(error, "Document generation")
  }
}
