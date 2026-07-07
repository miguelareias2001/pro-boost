import { type NextRequest, NextResponse } from "next/server"
import { mintCreditToken } from "@/lib/credits"
import { getClientIp } from "@/lib/rate-limit"
import { acquireMintLock, releaseMintLock } from "@/lib/claim-lock"
import { getPackPriceInCents } from "@/lib/pricing"
import type { PackId } from "@/lib/pricing"
import { handleApiError } from "@/lib/errors"
import { stripe } from "@/lib/stripe"
import { setCreditCookie } from "@/lib/credit-cookie"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { logInfo, logWarn, logAudit } from "@/lib/logger"
import { checkRateLimit, requireStripe, RATE_LIMITS, safeCompare } from "@/lib/request-utils"
import { atomicStripeClaim } from "@/lib/stripe-credits"

export async function POST(req: NextRequest) {
	try {
		// CSRF validation (was previously in Edge middleware)
		const csrfResult = validateCsrfRequest(req)
		if (!csrfResult.valid) {
			return NextResponse.json({ error: csrfResult.error }, { status: 403 })
		}

		// Rate limit by IP
		const clientIp = getClientIp(req)
		const rateLimitResponse = await checkRateLimit(
			`confirm:${clientIp}`,
			RATE_LIMITS.confirm.max,
			RATE_LIMITS.confirm.windowMs,
			"Too many confirmation attempts.",
		)
		if (rateLimitResponse) {
			logWarn("[credit-confirm]", "Rate limited", { clientIp })
			return rateLimitResponse
		}

		// Guard: Stripe must be configured
		const stripeResponse = requireStripe()
		if (stripeResponse) return stripeResponse

		const body = await req.json()
		const { paymentIntentId, clientSecret } = body as { paymentIntentId?: string; clientSecret?: string }

		// Guard: paymentIntentId is required
		if (!paymentIntentId || typeof paymentIntentId !== "string") {
			return NextResponse.json(
				{ error: "Payment Intent ID is required." },
				{ status: 400 }
			)
		}

		// Guard: clientSecret is required — proves the caller is the browser that
		// actually confirmed this payment, not just someone who obtained the
		// PaymentIntent ID (which appears in logs/webhooks/URLs and isn't secret).
		if (!clientSecret || typeof clientSecret !== "string") {
			return NextResponse.json(
				{ error: "Payment verification failed. Please contact support." },
				{ status: 403 }
			)
		}

		logInfo("[credit-confirm]", "Confirming credits", { paymentIntentId })

		// Retrieve the PaymentIntent from Stripe
		const paymentIntent = await stripe!.paymentIntents.retrieve(paymentIntentId)

		// Guard: the submitted client_secret must match this PaymentIntent's own secret
		// (constant-time compare — this is the actual proof-of-purchase check).
		if (!safeCompare(clientSecret, paymentIntent.client_secret ?? "")) {
			logWarn("[credit-confirm]", "Client secret mismatch — possible IDOR attempt", { paymentIntentId })
			return NextResponse.json(
				{ error: "Payment verification failed. Please contact support." },
				{ status: 403 }
			)
		}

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

		// Fast path: already finalized?
		if (paymentIntent.metadata.token_minted === "true") {
			logWarn("[credit-confirm]", "Already finalized", { paymentIntentId })
			return NextResponse.json(
				{ error: "Credits already claimed for this purchase." },
				{ status: 409 }
			)
		}

		// In-memory lock (catches same-instance races without Stripe calls)
		if (!(await acquireMintLock(paymentIntentId))) {
			logWarn("[credit-confirm]", "Lock contention", { paymentIntentId })
			return NextResponse.json(
				{ error: "Credit confirmation already in progress. Please wait a moment and try again." },
				{ status: 409 }
			)
		}

		try {
			// Atomic claim via Stripe CAS
			const claim = await atomicStripeClaim(paymentIntentId)

			if (!claim.won) {
				logWarn("[credit-confirm]", "CAS race detected", { paymentIntentId })
				return NextResponse.json(
					{ error: "Credits already claimed for this purchase." },
					{ status: 409 }
				)
			}

			// Extract metadata from the claimed PaymentIntent
			const claimed = claim.paymentIntent!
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

			// Re-verify payment amount matches expected pack price (defense-in-depth)
			// Fail-closed: if pricing lookup fails, do NOT proceed with minting
			// getPackPriceInCents imported statically
			const expectedAmount = getPackPriceInCents(packId)
			if (claimed.amount !== expectedAmount) {
				logWarn("[credit-confirm]", "Amount mismatch", { paymentIntentId, paidAmount: claimed.amount, expectedAmount, packId })
				return NextResponse.json(
					{ error: "Payment amount verification failed. Please contact support." },
					{ status: 400 }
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
			await stripe!.paymentIntents.update(paymentIntentId, {
				metadata: { ...claimed.metadata, token_minted: "true", credit_token: creditToken },
			})

			logAudit("[credit-confirm]", "credits_confirmed", { paymentIntentId, packId, creditsTotal })

			const response = NextResponse.json({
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
