import { extractTextFromFile } from "@/lib/extract-text"
import { verifyCreditToken, useCredit, getReplacementCreditToken, refreshCreditToken, mintCreditToken, type CreditPayload } from "@/lib/credits"
import { setCreditCookie, clearCreditCookie } from "@/lib/credit-cookie"
import { backupCreditUsage, getStripeTokenState } from "@/lib/stripe-credits"
import { handleApiError, AppError, ConfigurationError } from "@/lib/errors"
import { logError, logWarn, logInfo, logAudit } from "@/lib/logger"
import { evaluateResumeText } from "@/lib/evaluate/engine"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { extractCreditToken } from "@/lib/request-utils"

import { type NextRequest, NextResponse } from "next/server"
import type { EvaluateResumeRequest } from "@/lib/types"

export const runtime = "nodejs"
export const maxDuration = 120 // 2 minutes — single call should be faster

export async function POST(req: NextRequest): Promise<NextResponse> {
  const t0 = Date.now()
  const isDebug = process.env.ENABLE_DEBUG_LOGGING === "true"
  const step = (n: string, since: number) => {
    if (isDebug) logInfo("[evaluate-timing]", `${n} — ${Date.now() - since}ms (total ${Date.now() - t0}ms)`)
  }
  let creditToken: string | undefined
  let currentStep = "init"
  let sourceResumeText: string | undefined
  let hadFile = false
  try {
    // CSRF validation
    currentStep = "csrf"
    const csrfResult = validateCsrfRequest(req)
    if (!csrfResult.valid) {
      logError("[evaluate]", `CSRF validation failed: ${csrfResult.error}`)
      // No category here: a stale/missing CSRF token is NOT an expired credit
      // session, so labeling it "auth" would wrongly surface a "Recover Credits"
      // CTA. The credit cookie is intentionally left intact (CSRF failure is not
      // a credit problem) — a page reload reissues the token.
      const response = NextResponse.json({ error: csrfResult.error, internalId: crypto.randomUUID() }, { status: 403 })
      return response
    }
    step("1. CSRF check", t0)

    // --- Credit verification ---
    currentStep = "credit-verify"
    creditToken = extractCreditToken(req) ?? undefined

    if (!creditToken) {
      const response = NextResponse.json({ error: "Credit token required. Please purchase credits to continue.", category: "auth", internalId: crypto.randomUUID() }, { status: 401 })
      clearCreditCookie(req, response)
      return response
    }
    let creditPayload: CreditPayload
    try {
      creditPayload = await verifyCreditToken(creditToken)
    } catch {
      const response = NextResponse.json({ error: "Invalid or expired credit token. Please recover your credits.", category: "auth", internalId: crypto.randomUUID() }, { status: 401 })
      clearCreditCookie(req, response)
      return response
    }
    if (creditPayload.creditsUsed >= creditPayload.creditsTotal) {
      return NextResponse.json({ error: "No credits remaining. Please purchase a new credit pack.", category: "payment", internalId: crypto.randomUUID() }, { status: 402 })
    }
    step("2. Credit verify", t0)

    // --- Parse request ---
    currentStep = "parse"
    const formData = await req.formData()
    step("3. Form parse", t0)
    const resumeFile = formData.get("resumeFile") as File | null
    const resumeText = formData.get("resumeText") as string | null
    const jobDescription = ((formData.get("jobDescription") as string | null) ?? "").trim()
    const targetRole = formData.get("targetRole") as string | undefined
    const seniority = formData.get("seniority") as EvaluateResumeRequest["seniority"] | undefined

    // The JD anchors all scoring and tailoring (spec §2) — the paid flow refuses
    // to run without it. The free quick-check keeps the JD optional. No category:
    // the client would replace this message with a generic one.
    if (!jobDescription) {
      return NextResponse.json(
        {
          error:
            "A job description is required. Paste the posting for the job you're applying to — the evaluation and tailored resume are anchored to it.",
          internalId: crypto.randomUUID(),
        },
        { status: 400 },
      )
    }

    // Withdrawal-right consent (Art. 16(m) DPRCR): digital content delivered
    // online loses the 14-day withdrawal right ONLY if the consumer consented
    // and acknowledged losing it before delivery. Captured in the pre-consume
    // dialog. Refuse to consume a credit without it.
    const withdrawalConsent = formData.get("withdrawalConsent")
    const withdrawalConsentTs = formData.get("withdrawalConsentTs") as string | null
    if (withdrawalConsent !== "true") {
      return NextResponse.json(
        {
          error:
            "Withdrawal-right consent is required before evaluating. Please confirm in the dialog.",
          category: "validation",
          internalId: crypto.randomUUID(),
        },
        { status: 400 },
      )
    }

    if (!process.env.LLMBASE_API_KEY) {
      throw new ConfigurationError("LLMBase API key not configured")
    }

    // --- Extract resume text (file upload or paste) ---
    currentStep = "extract-text"

    if (resumeFile) {
      hadFile = true
      const extractionResult = await extractTextFromFile(resumeFile)
      // Reject sub-threshold output: extract-text already ran the OCR fallback
      // below this length, so < 100 chars means the file is genuinely unreadable
      // (image-based/scanned with no recoverable text). Shipping such noise to the
      // AI would burn a credit on a hallucinated evaluation of nothing.
      if (!extractionResult.text || extractionResult.text.length < 100) {
        throw new AppError(
          "Could not extract text from the uploaded file.",
          "Could not extract text from the uploaded file. The file may be image-based or scanned. Please paste your resume text instead.",
          422,
        )
      }
      sourceResumeText = extractionResult.text
    } else if (resumeText) {
      sourceResumeText = resumeText
    } else {
      throw new AppError("No resume content provided.", "No resume provided. Please upload a file or paste your resume text.", 400)
    }

    // --- Delegate evaluation to engine ---
    currentStep = "ai-eval"
    const tAiStart = Date.now()
    const { response, fromCache } = await evaluateResumeText({
      resumeText: sourceResumeText,
      jobDescription,
      targetRole: targetRole || undefined,
      seniority: seniority || undefined,
    })

    step("4. AI evaluation", tAiStart)

    // Add request-level fields that the engine doesn't set
    response.targetRole = targetRole || undefined
    response.seniority = seniority || undefined
    response.jobDescription = jobDescription

    // Cache hit — return without consuming a credit
    if (fromCache) {
      logInfo("[evaluate]", "Returning cached evaluation — no credit consumed")
      const cachedResponse = NextResponse.json(response)
      return cachedResponse
    }

    // --- Consume credit AFTER AI work + parsing succeed ---
    currentStep = "credit-consume"
    let newToken: string = creditToken
    const tCreditStart = Date.now()

    // Record withdrawal-right consent as an audit event tied to this purchase.
    // Email is intentionally omitted here — the purchaseId + timestamp are
    // sufficient to prove consent; PII lives in the payment record.
    logAudit("[evaluate]", "withdrawal_consent", {
      purchaseId: creditPayload.purchaseId,
      packId: creditPayload.packId,
      consentTs: withdrawalConsentTs ? Number(withdrawalConsentTs) : null,
      consentGiven: true,
    })

    try {
      const creditResult = await useCredit(creditToken)
      newToken = creditResult.newToken

      // Await Stripe backup — prevents credit recovery exploits if serverless terminates early.
      // Credit is already consumed (newToken is valid); backup is for reconciliation.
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
        logError("[evaluate]", `Stripe backup failed for PI ${creditPayload.purchaseId} (non-fatal)`, backupError)
      }
    } catch (creditError) {
      // Credit consumption failed (e.g., race condition, stale KV after restart, previous attempt consumed credit)
      // The evaluation succeeded — try multiple recovery strategies before giving up
      logError("[evaluate]", "Credit consumption failed after successful evaluation:", creditError)

      // Strategy 1: Recover replacement token from KV (concurrent request won)
      const replacement = await getReplacementCreditToken(creditToken)
      if (replacement) {
        newToken = replacement
        logInfo("[evaluate]", "Recovered replacement token from concurrent request")
      } else {
        // Strategy 2: Refresh JWT against Stripe metadata (stale token after restart)
        try {
          const refreshed = await refreshCreditToken(creditToken)
          if (refreshed) {
            newToken = refreshed
            logInfo("[evaluate]", "Refreshed stale credit token from Stripe state")
          } else {
            // Strategy 3: Mint directly from Stripe-verified state as last resort
            const stripeState = await getStripeTokenState(creditPayload.purchaseId)
            const actualUsed = stripeState.creditsUsed ?? creditPayload.creditsUsed
            if (actualUsed < creditPayload.creditsTotal) {
              newToken = await mintCreditToken({
                purchaseId: creditPayload.purchaseId,
                email: creditPayload.email,
                packId: creditPayload.packId,
                creditsTotal: creditPayload.creditsTotal,
                creditsUsed: actualUsed,
              })
              logInfo("[evaluate]", "Minted recovery token from Stripe state", { actualUsed })
            } else {
              // All credits genuinely consumed via Stripe
              return NextResponse.json(
                { error: "All credits have been consumed. Please purchase a new credit pack." },
                { status: 402 }
              )
            }
          }
        } catch (recoveryError) {
          logError("[evaluate]", "All credit recovery strategies failed:", recoveryError)
          return NextResponse.json(
            {
              error: "Your evaluation was processed but credit could not be confirmed. Please try again — your credit has not been consumed.",
            },
            { status: 409 }
          )
        }
      }
    }

    // Attach the credit token (always the consumed version — new or recovered replacement)
    // creditToken only sent via HttpOnly cookie (W7)

    step("5. Credit consume", tCreditStart)
    const nextResponse = NextResponse.json(response)
    setCreditCookie(req, nextResponse, newToken)
    logInfo("[evaluate-timing]", `TOTAL — ${Date.now() - t0}ms`)
    return nextResponse
  } catch (error) {
    return handleApiError(error, "Resume evaluation", {
      step: currentStep,
      elapsedMs: Date.now() - t0,
      hadFile,
      textLength: sourceResumeText?.length,
    })
  }
}
