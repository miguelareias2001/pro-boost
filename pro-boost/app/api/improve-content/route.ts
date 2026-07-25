import { createHash } from "crypto"
import { type NextRequest, NextResponse } from "next/server"
import type { FormData } from "@/lib/types"
import type { EvaluationSummary } from "@/lib/evaluate/summary"
import { verifyCreditToken } from "@/lib/credits"
import { getStripeCreditsUsed } from "@/lib/stripe-credits"
import { handleApiError } from "@/lib/errors"
import { clearCreditCookie } from "@/lib/credit-cookie"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { improveResumeContent, type ImprovedContent } from "@/lib/workflow/content-improver"
import { findMarkerGaps } from "@/lib/workflow/gap-markers"
import { logInfo, logWarn } from "@/lib/logger"
import { extractCreditToken, checkRateLimit, RATE_LIMITS } from "@/lib/request-utils"
import { persistentKv } from "@/lib/kv"

export const runtime = "nodejs"
export const maxDuration = 300

const IMPROVE_CACHE_TTL_SECONDS = 24 * 60 * 60

// The improve step must run at most ONCE per corrected dataset (free LLM call, paid flow
// invariant). The cache is the server-side guard: a retry, refresh, or duplicate client
// call returns the stored result instead of spending another model call.
function improveCacheKey(formData: FormData, context: EvaluationSummary): string {
  const payload = [
    // Bump on every improver-prompt change, or cached content written under the old rules
    // (score-chasing result clauses, source-language skills) keeps being served.
    "v2",
    context.sourceResumeText ?? "",
    context.jobDescription ?? "",
    context.detectedLanguage ?? "",
    JSON.stringify(formData),
  ].join("|")
  return `improve:${createHash("sha256").update(payload).digest("hex").slice(0, 32)}`
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const csrfResult = validateCsrfRequest(req)
    if (!csrfResult.valid) {
      return NextResponse.json({ error: csrfResult.error }, { status: 403 })
    }

    // --- Credit verification (credit already consumed at evaluation time) ---
    const creditToken = extractCreditToken(req)
    if (!creditToken) {
      logWarn("[improve]", "No credit token provided")
      const response = NextResponse.json({ error: "Credit token required." }, { status: 401 })
      clearCreditCookie(req, response)
      return response
    }
    let creditPayload
    try {
      creditPayload = await verifyCreditToken(creditToken)
    } catch {
      logWarn("[improve]", "Invalid or expired credit token")
      const response = NextResponse.json({ error: "Invalid or expired credit token." }, { status: 401 })
      clearCreditCookie(req, response)
      return response
    }
    if (creditPayload.creditsUsed === 0) {
      logWarn("[improve]", "No credits used — evaluation not done", { purchaseId: creditPayload.purchaseId })
      return NextResponse.json(
        { error: "No evaluation found. Please evaluate a resume first." },
        { status: 403 },
      )
    }
    const stripeCreditsUsed = await getStripeCreditsUsed(creditPayload.purchaseId)
    if (stripeCreditsUsed !== null && (!Number.isFinite(stripeCreditsUsed) || stripeCreditsUsed <= 0)) {
      logWarn("[improve]", "Stripe cross-check failed — no evaluation consumed", { purchaseId: creditPayload.purchaseId, stripeCreditsUsed })
      return NextResponse.json(
        { error: "No evaluation found. Please evaluate a resume first." },
        { status: 403 },
      )
    }
    if (stripeCreditsUsed === null) {
      logWarn("[improve]", "Stripe unavailable — skipping cross-check (JWT-only trust)", { purchaseId: creditPayload.purchaseId })
    }
    // --- End credit verification ---

    // Shares the generate bucket ON PURPOSE: improve + generate together must not exceed
    // the free-LLM budget the old single generate call had. A separate bucket would double
    // the per-purchase inference surface (security review finding). The KV cache below is
    // a cost optimization for honest clients, not the guard — this rate limit is the guard.
    const rateLimitResponse = await checkRateLimit(
      `generate:${creditPayload.purchaseId}`,
      RATE_LIMITS.generate.max,
      RATE_LIMITS.generate.windowMs,
      "Too many improvement requests.",
    )
    if (rateLimitResponse) {
      logWarn("[improve]", "Rate limited", { purchaseId: creditPayload.purchaseId })
      return rateLimitResponse
    }

    const { formData, evaluationContext }: { formData: FormData; evaluationContext?: EvaluationSummary } = await req.json()

    // Cost amplification guard: the payload feeds an LLM prompt token-for-token.
    if (JSON.stringify(formData ?? null).length > 100_000) {
      return NextResponse.json({ error: "Form data too large." }, { status: 413 })
    }

    if (!evaluationContext?.jobDescription?.trim() || !evaluationContext.sourceResumeText?.trim()) {
      return NextResponse.json(
        { error: "A job description is required. Please evaluate your resume against a job posting first." },
        { status: 400 },
      )
    }
    if (!process.env.LLMBASE_API_KEY) {
      return NextResponse.json({ error: "LLMBase API key not configured" }, { status: 500 })
    }

    const cacheKey = improveCacheKey(formData, evaluationContext)
    const cached = await persistentKv.get(cacheKey)
    if (cached) {
      try {
        const improvedContent = JSON.parse(cached) as ImprovedContent
        logInfo("[improve]", "Cache hit — improve step not re-run")
        return NextResponse.json({ improvedContent, gaps: findMarkerGaps(improvedContent), fromCache: true })
      } catch {
        // Cache corrupt — fall through and regenerate
      }
    }

    const improvedContent = await improveResumeContent({
      formData,
      evaluationContext,
      iteration: 0,
      maxIterations: 1,
      language: evaluationContext.detectedLanguage,
    })

    try {
      await persistentKv.setnxex(cacheKey, JSON.stringify(improvedContent), IMPROVE_CACHE_TTL_SECONDS)
    } catch {
      // Cache write failure is non-fatal — the client-side guard still prevents re-runs.
    }

    const gaps = findMarkerGaps(improvedContent)
    logInfo("[improve]", "Content improved", { gaps: gaps.length })
    return NextResponse.json({ improvedContent, gaps })
  } catch (error) {
    return handleApiError(error, "Content improvement")
  }
}
