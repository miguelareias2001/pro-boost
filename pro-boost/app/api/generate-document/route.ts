import { type NextRequest, NextResponse } from "next/server"
import type { GenerateDocumentRequest, EnhancedEvaluateResumeResponse } from "@/lib/types"
import { verifyCreditToken } from "@/lib/credits"
import { getStripeCreditsUsed } from "@/lib/stripe-credits"
import { handleApiError } from "@/lib/errors"
import { clearCreditCookie } from "@/lib/credit-cookie"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { runResumeImprovementWorkflow } from "@/lib/workflow/resume-workflow"
import { RESUME_IMPROVEMENT_FAST_PATH_THRESHOLD } from "@/lib/workflow/resume-improvement"
import { improveResumeContent } from "@/lib/workflow/content-improver"
import { generateResumeHtml } from "@/lib/workflow/resume-generation"
import { evaluateResumeText } from "@/lib/evaluate/engine"
import { extractTextContent } from "@/lib/validate-html"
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

    const { formData, evaluationContext, photoDataUri }: GenerateDocumentRequest & { evaluationContext?: import("@/lib/evaluate/summary").EvaluationSummary } = await req.json()

    // Extract language from evaluation context (detected during resume evaluation)
    const language = evaluationContext?.detectedLanguage || "en"

    // Validate required environment variable
    if (!process.env.LLMBASE_API_KEY) {
      return NextResponse.json({ error: "LLMBase API key not configured" }, { status: 500 })
    }

    logInfo("[generate]", "Document generation requested", { hasEvaluationContext: !!evaluationContext })

    if (evaluationContext?.sourceResumeText) {
      const initialScore = evaluationContext.overallScore ?? 0

      if (initialScore >= RESUME_IMPROVEMENT_FAST_PATH_THRESHOLD) {
        logInfo("[generate]", "High initial score — fast-path with content improvement", { initialScore })
        try {
          // Run content improvement first, then format (same two-step pipeline as workflow)
          const improvedContent = await improveResumeContent({
            formData, evaluationContext, iteration: 0, maxIterations: 1, language,
          }).catch((err) => {
            logWarn("[generate]", "Content improvement failed in fast-path", { error: err instanceof Error ? err.message : String(err) })
            return undefined
          })
          const content = await generateResumeHtml({ formData, evaluationContext, iteration: 0, maxIterations: 1, language, improvedContent: improvedContent ?? undefined, preferredStyle: formData.preferredStyle, photoDataUri })

          // Fast-path users (score ≥75) were missing the "money shot" score card
          // that iterative users see. Run one try/catch evaluation on the generated
          // content so we can show before → after. Wrapped so a scoring failure
          // never blocks a successfully generated resume.
          let finalEvaluation: EnhancedEvaluateResumeResponse | undefined
          try {
            const generatedText = extractTextContent(content)
            if (generatedText && generatedText.length >= 100) {
              const evalResult = await evaluateResumeText({
                resumeText: generatedText,
                targetRole: evaluationContext.targetRole,
                seniority: evaluationContext.seniority as "junior" | "mid" | "senior" | "lead" | undefined,
                jobDescription: evaluationContext.jobDescription,
                // Non-credit rescore for the before/after card — must not pollute
                // the shared eval cache (would let a later paid re-eval bypass credit).
                skipCache: true,
              })
              finalEvaluation = evalResult.response
              logInfo("[generate]", "Fast-path final evaluation attached", {
                initialScore, finalScore: finalEvaluation.overallScore,
              })
            }
          } catch (evalError) {
            logWarn("[generate]", "Fast-path final evaluation failed (non-fatal)", {
              error: evalError instanceof Error ? evalError.message : String(evalError),
            })
          }

          return NextResponse.json({ content, type: "resume", variation: 1, finalEvaluation }, { headers: { "X-AI-Generated": "true" } })
        } catch (fastGenError) {
          return handleApiError(fastGenError, "Fast-path generation")
        }
      }

      try {
        logInfo("[generate]", "Running improvement workflow")
        const workflowResult = await runResumeImprovementWorkflow({
          formData,
          evaluationContext,
          language,
          preferredStyle: formData.preferredStyle,
          photoDataUri,
        })

        logInfo("[generate]", "Improvement workflow complete", { reachedTarget: workflowResult.reachedTarget, finalScore: workflowResult.finalEvaluation.overallScore })
        return NextResponse.json(workflowResult, { headers: { "X-AI-Generated": "true" } })
      } catch (workflowError) {
        return handleApiError(workflowError, "Resume improvement workflow")
      }
    }

    logInfo("[generate]", "Running simple generation")
    const content = await generateResumeHtml({
      formData,
      evaluationContext,
      iteration: 0,
      maxIterations: 1,
      language,
      preferredStyle: formData.preferredStyle,
      photoDataUri,
    })

    return NextResponse.json({
      content,
      type: "resume",
      variation: 1,
    }, { headers: { "X-AI-Generated": "true" } })
  } catch (error) {
    return handleApiError(error, "Document generation")
  }
}
