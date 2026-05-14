import { type NextRequest, NextResponse, connection } from "next/server"
import { mintCreditToken } from "@/lib/credits"
import { rateLimit, getClientIp } from "@/lib/rate-limit"
import { acquireMintLock, releaseMintLock } from "@/lib/claim-lock"
import type { PackId } from "@/lib/pricing"
import { handleApiError } from "@/lib/errors"
import { stripe } from "@/lib/stripe"
import { setCreditCookie } from "@/lib/credit-cookie"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { logInfo, logWarn, logAudit } from "@/lib/logger"

export async function POST(req: NextRequest) {
	try {
		// CSRF validation (was previously in Edge middleware)
		const csrfResult = validateCsrfRequest(req)
		if (!csrfResult.valid) {
			return NextResponse.json({ error: csrfResult.error }, { status: 403 })
		}

		// Rate limit by IP — 10 confirmations per minute
		const clientIp = getClientIp(req, { remoteAddress: (connection as any)?.remoteAddress })
		const { allowed, retryAfterMs } = await rateLimit(
			`confirm:${clientIp}`,
			10,
			60 * 1000
		)

		if (!allowed) {
			const retryAfterSeconds = Math.ceil(retryAfterMs / 1000)
			logWarn("[credit-confirm]", "Rate limited", { clientIp })
			return NextResponse.json(
				{ error: `Too many confirmation attempts. Please try again in ${retryAfterSeconds} seconds.` },
				{
					status: 429,
					headers: { "Retry-After": String(retryAfterSeconds) },
				}
			)
		}

		// Guard: Stripe must be configured
		if (!stripe) {
			return NextResponse.json(
				{ error: "Payment processing is not configured. Please try again later." },
				{ status: 500 }
			)
		}

		const body = await req.json()
		const { paymentIntentId } = body as { paymentIntentId?: string }

		// Guard: paymentIntentId is required
		if (!paymentIntentId || typeof paymentIntentId !== "string") {
			return NextResponse.json(
				{ error: "Payment Intent ID is required." },
				{ status: 400 }
			)
		}

		logInfo("[credit-confirm]", "Confirming credits", { paymentIntentId })

		// Retrieve the PaymentIntent from Stripe
		const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

		// Guard: payment must have succeeded
		if (paymentIntent.status !== "succeeded") {
			logWarn("[credit-confirm]", "Payment not succeeded", { paymentIntentId, status: paymentIntent.status })
			return NextResponse.json(
				{ error: "Payment has not been completed. Please complete payment first." },
				{ status: 402 }
			)
		}

		// Guard: must be a credit pack purchase
		if (paymentIntent.metadata.type !== "credit_pack") {
			logWarn("[credit-confirm]", "Invalid payment type", { paymentIntentId, type: paymentIntent.metadata.type })
			return NextResponse.json(
				{ error: "Invalid payment type. This payment is not a credit pack purchase." },
				{ status: 400 }
			)
		}

		// === Phase 1: Atomic claim — prevent double-claiming ===

		// Check 1: Fast path — already finalized?
		if (paymentIntent.metadata.token_minted === "true") {
			logWarn("[credit-confirm]", "Already finalized", { paymentIntentId })
			return NextResponse.json(
				{ error: "Credits already claimed for this purchase." },
				{ status: 409 }
			)
		}

		// Check 2: In-memory lock (catches same-instance races without Stripe calls)
		if (!(await acquireMintLock(paymentIntentId))) {
			logWarn("[credit-confirm]", "Lock contention", { paymentIntentId })
			return NextResponse.json(
				{ error: "Credit confirmation already in progress. Please wait a moment and try again." },
				{ status: 409 }
			)
		}

		try {
			// Check 3: Atomic claim via Stripe — write our claimId, then verify we won the race
			const claimId = crypto.randomUUID()
			await stripe.paymentIntents.update(paymentIntentId, {
				metadata: { token_minted: `claiming:${claimId}` },
			})

			const claimed = await stripe.paymentIntents.retrieve(paymentIntentId)

			if (claimed.metadata.token_minted !== `claiming:${claimId}`) {
				logWarn("[credit-confirm]", "CAS race detected", { paymentIntentId, claimId })
				return NextResponse.json(
					{ error: "Credits already claimed for this purchase." },
					{ status: 409 }
				)
			}

			// Extract metadata from the re-read PaymentIntent
			const packId = claimed.metadata.pack_id as PackId
			const email = claimed.metadata.customer_email
			const creditsTotal = Number(claimed.metadata.credits_total)

			// Guard: required metadata must be present
			if (!packId || !email || !creditsTotal) {
				logWarn("[credit-confirm]", "Incomplete metadata", { paymentIntentId, packId: !!packId, email: !!email, creditsTotal })
				return NextResponse.json(
					{ error: "Incomplete purchase metadata. Please contact support." },
					{ status: 500 }
				)
			}

			// === Phase 2: Mint credit token (only the race winner reaches here) ===
			const creditToken = await mintCreditToken({
				purchaseId: claimed.id,
				email,
				packId,
				creditsTotal,
				creditsUsed: 0,
			})

			// Finalize: mark as minted and store token for recovery
			await stripe.paymentIntents.update(paymentIntentId, {
			metadata: { token_minted: "true", credit_token: creditToken },
			})

			logAudit("[credit-confirm]", "credits_confirmed", { paymentIntentId, packId, creditsTotal })

			const response = NextResponse.json({
				creditToken,
				balance: {
					total: creditsTotal,
					used: 0,
					remaining: creditsTotal,
				},
			})
			setCreditCookie(req, response, creditToken)
			return response
		} finally {
			await releaseMintLock(paymentIntentId)
		}
	} catch (error) {
		return handleApiError(error, "Credit confirmation")
	}
}
