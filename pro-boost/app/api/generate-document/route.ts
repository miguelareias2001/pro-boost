import { type NextRequest, NextResponse } from "next/server"
import type { GenerateDocumentRequest } from "@/lib/types"
import { verifyCreditToken } from "@/lib/credits"
import { getStripeCreditsUsed } from "@/lib/stripe-credits"
import { handleApiError } from "@/lib/errors"
import { getCreditCookie, clearCreditCookie } from "@/lib/credit-cookie"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { runResumeImprovementWorkflow } from "@/lib/workflow/resume-workflow"
import { generateResumeHtml } from "@/lib/workflow/resume-generation"
import { logInfo, logWarn } from "@/lib/logger"

export const runtime = "nodejs"
export const maxDuration = 300 // 5 minutes for Vercel/serverless

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    // CSRF validation (was previously in Edge middleware)
    const csrfResult = validateCsrfRequest(req)
    if (!csrfResult.valid) {
      return NextResponse.json({ error: csrfResult.error }, { status: 403 })
    }

    // --- Credit verification (credit already consumed at evaluation time) ---
    // Read token from HttpOnly cookie (preferred) or Authorization header (fallback for migration)
    const creditToken = getCreditCookie(req) ?? (() => {
      const authHeader = req.headers.get("Authorization")
      return authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null
    })()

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
    if (stripeCreditsUsed !== null && stripeCreditsUsed === 0) {
      logWarn("[generate]", "Stripe cross-check failed — no evaluation consumed", { purchaseId: creditPayload.purchaseId })
      return NextResponse.json(
        { error: "No evaluation found. Please evaluate a resume first before generating documents." },
        { status: 403 }
      )
    }
    // --- End credit verification ---

    const { formData, evaluationContext }: GenerateDocumentRequest & { evaluationContext?: import("@/lib/evaluate/summary").EvaluationSummary } = await req.json()

    // Validate required environment variable
    if (!process.env.TOGETHER_API_KEY) {
      return NextResponse.json({ error: "Together AI API key not configured" }, { status: 500 })
    }

    logInfo("[generate]", "Document generation requested", { hasEvaluationContext: !!evaluationContext })

    if (evaluationContext?.sourceResumeText) {
      const SKIP_WORKFLOW_THRESHOLD = 82
      const initialScore = evaluationContext.overallScore ?? 0

      if (initialScore >= SKIP_WORKFLOW_THRESHOLD) {
        logInfo("[generate]", "High initial score — skipping iterative workflow", { initialScore })
        try {
          const content = await generateResumeHtml({ formData, evaluationContext, iteration: 0, maxIterations: 1 })
          return NextResponse.json({ content, type: "resume", variation: 1 })
        } catch (fastGenError) {
          return handleApiError(fastGenError, "Fast-path generation")
        }
      }

      try {
        logInfo("[generate]", "Running improvement workflow")
        const workflowResult = await runResumeImprovementWorkflow({
          formData,
          evaluationContext,
        })

        logInfo("[generate]", "Improvement workflow complete", { reachedTarget: workflowResult.reachedTarget, finalScore: workflowResult.finalEvaluation.overallScore })
        return NextResponse.json(workflowResult)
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
    })

    return NextResponse.json({
      content,
      type: "resume",
      variation: 1,
    })
  } catch (error) {
    return handleApiError(error, "Document generation")
  }
}
