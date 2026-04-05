import { type NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { mintCreditToken } from "@/lib/credits"
import { rateLimit } from "@/lib/rate-limit"
import { acquireMintLock, releaseMintLock } from "@/lib/claim-lock"
import type { PackId } from "@/lib/pricing"

const stripe = process.env.STRIPE_SECRET_KEY
	? new Stripe(process.env.STRIPE_SECRET_KEY, {
			apiVersion: "2025-08-27.basil",
		})
	: null

/** Extract client IP from standard proxy headers */
function getClientIp(req: NextRequest): string {
	return (
		req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
		|| req.headers.get("x-real-ip")
		|| "unknown"
	)
}

export async function POST(req: NextRequest) {
	try {
		// Guard: Stripe must be configured
		if (!stripe) {
			return NextResponse.json(
				{ error: "Payment processing is not configured. Please try again later." },
				{ status: 500 }
			)
		}

		// Rate limit by IP — 10 confirmations per minute
		const clientIp = getClientIp(req)
		const { allowed, retryAfterMs } = rateLimit(
			`confirm:${clientIp}`,
			10,
			60 * 1000
		)

		if (!allowed) {
			const retryAfterSeconds = Math.ceil(retryAfterMs / 1000)
			return NextResponse.json(
				{ error: `Too many confirmation attempts. Please try again in ${retryAfterSeconds} seconds.` },
				{
					status: 429,
					headers: { "Retry-After": String(retryAfterSeconds) },
				}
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

		// Retrieve the PaymentIntent from Stripe
		const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

		// Guard: payment must have succeeded
		if (paymentIntent.status !== "succeeded") {
			return NextResponse.json(
				{ error: "Payment has not been completed. Please complete payment first." },
				{ status: 402 }
			)
		}

		// Guard: must be a credit pack purchase
		if (paymentIntent.metadata.type !== "credit_pack") {
			return NextResponse.json(
				{ error: "Invalid payment type. This payment is not a credit pack purchase." },
				{ status: 400 }
			)
		}

		// === Phase 1: Atomic claim — prevent double-claiming ===

		// Check 1: Fast path — already finalized?
		if (paymentIntent.metadata.token_minted === "true") {
			return NextResponse.json(
				{ error: "Credits already claimed for this purchase." },
				{ status: 409 }
			)
		}

		// Check 2: In-memory lock (catches same-instance races without Stripe calls)
		if (!acquireMintLock(paymentIntentId)) {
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

			// Finalize: mark as minted
			await stripe.paymentIntents.update(paymentIntentId, {
				metadata: { token_minted: "true" },
			})

			return NextResponse.json({
				creditToken,
				balance: {
					total: creditsTotal,
					used: 0,
					remaining: creditsTotal,
				},
			})
		} finally {
			releaseMintLock(paymentIntentId)
		}
	} catch (error) {
		console.error("Credit confirmation error:", error)

		const message = error instanceof Error ? error.message : "Credit confirmation failed"
		return NextResponse.json({ error: message }, { status: 500 })
	}
}
