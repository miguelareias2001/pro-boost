import { extractTextFromFile } from "@/lib/extract-text"
import { verifyCreditToken, useCredit, getReplacementCreditToken, refreshCreditToken, mintCreditToken, type CreditPayload } from "@/lib/credits"
import { setCreditCookie, clearCreditCookie } from "@/lib/credit-cookie"
import { backupCreditUsage, getStripeTokenState } from "@/lib/stripe-credits"
import { handleApiError } from "@/lib/errors"
import { logError, logWarn, logInfo } from "@/lib/logger"
import { evaluateResumeText } from "@/lib/evaluate/engine"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { extractCreditToken } from "@/lib/request-utils"

import { type NextRequest, NextResponse } from "next/server"
import type { EvaluateResumeRequest } from "@/lib/types"

export const runtime = "nodejs"
export const maxDuration = 120 // 2 minutes — single call should be faster

export async function POST(req: NextRequest): Promise<NextResponse> {
  let creditToken: string | undefined
  try {
    // CSRF validation
    const csrfResult = validateCsrfRequest(req)
    if (!csrfResult.valid) {
      return NextResponse.json({ error: csrfResult.error }, { status: 403 })
    }

    // --- Credit verification ---
    creditToken = extractCreditToken(req) ?? undefined

    if (!creditToken) {
      const response = NextResponse.json({ error: "Credit token required. Please purchase credits to continue." }, { status: 401 })
      clearCreditCookie(req, response)
      return response
    }
    let creditPayload: CreditPayload
    try {
      creditPayload = await verifyCreditToken(creditToken)
    } catch {
      const response = NextResponse.json({ error: "Invalid or expired credit token. Please recover your credits." }, { status: 401 })
      clearCreditCookie(req, response)
      return response
    }
    if (creditPayload.creditsUsed >= creditPayload.creditsTotal) {
      return NextResponse.json({ error: "No credits remaining. Please purchase a new credit pack." }, { status: 402 })
    }

    // --- Parse request ---
    const formData = await req.formData()
    const resumeFile = formData.get("resumeFile") as File | null
    const resumeText = formData.get("resumeText") as string | null
    const jobDescription = formData.get("jobDescription") as string | undefined
    const targetRole = formData.get("targetRole") as string | undefined
    const seniority = formData.get("seniority") as EvaluateResumeRequest["seniority"] | undefined

    if (!process.env.LLMBASE_API_KEY) {
      return NextResponse.json({ error: "LLMBase API key not configured" }, { status: 500 })
    }

    // --- Extract resume text (file upload or paste) ---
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
    } else if (resumeText) {
      sourceResumeText = resumeText
    } else {
      return NextResponse.json({ error: "No resume provided." }, { status: 400 })
    }

    // --- Delegate evaluation to engine ---
    const { response, fromCache } = await evaluateResumeText({
      resumeText: sourceResumeText,
      jobDescription: jobDescription || undefined,
      targetRole: targetRole || undefined,
      seniority: seniority || undefined,
    })

    // Add request-level fields that the engine doesn't set
    response.targetRole = targetRole || undefined
    response.seniority = seniority || undefined
    response.jobDescription = jobDescription || undefined

    // Cache hit — return without consuming a credit
    if (fromCache) {
      logInfo("[evaluate]", "Returning cached evaluation — no credit consumed")
      const cachedResponse = NextResponse.json(response)
      return cachedResponse
    }

    // --- Consume credit AFTER AI work + parsing succeed ---
    let newToken: string = creditToken
    try {
      const creditResult = await useCredit(creditToken)
      newToken = creditResult.newToken

      // Fire Stripe backup async — non-critical metadata, don't block the response.
      // Credit is already consumed (newToken is valid); backup is only for reconciliation.
      verifyCreditToken(newToken)
        .then((newPayload) =>
          backupCreditUsage(
            creditPayload.purchaseId,
            creditResult.resolvedCreditsUsed + 1,
            creditPayload.packId,
            creditPayload.creditsTotal,
            creditPayload.email,
            newPayload.jti,
          )
        )
        .then((backupResult) => {
          if (!backupResult.ok) {
            logWarn("[evaluate]", `Stripe backup skipped for PI ${creditPayload.purchaseId}`)
          }
        })
        .catch((backupError) => {
          logError("[evaluate]", `Stripe backup failed for PI ${creditPayload.purchaseId} (non-fatal)`, backupError)
        })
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
              creditToken,
            },
            { status: 409 }
          )
        }
      }
    }

    // Attach the credit token (always the consumed version — new or recovered replacement)
    ;(response as any).creditToken = newToken

    const nextResponse = NextResponse.json(response)
    setCreditCookie(req, nextResponse, newToken)
    return nextResponse
  } catch (error) {
    // Log detailed error for debugging
    console.error("[evaluate-resume] ERROR TYPE:", error?.constructor?.name)
    console.error("[evaluate-resume] DETAILED ERROR:", error)
    console.error("[evaluate-resume] ERROR MESSAGE:", error instanceof Error ? error.message : String(error))
    console.error("[evaluate-resume] ERROR KEYS:", error ? Object.keys(error) : 'none')

    // Write to file for post-mortem
    try {
      const fs = await import('fs')
      const logFile = '/tmp/evaluate-error.log'
      const errorData = {
        timestamp: new Date().toISOString(),
        type: error?.constructor?.name,
        message: error instanceof Error ? error.message : String(error),
        fullError: String(error),
        keys: error ? Object.keys(error) : 'none',
        stack: error instanceof Error ? error.stack : undefined,
      }
      fs.appendFileSync(logFile, JSON.stringify(errorData, null, 2) + '\n')
    } catch {}

    return handleApiError(error, "Resume evaluation")
  }
}
