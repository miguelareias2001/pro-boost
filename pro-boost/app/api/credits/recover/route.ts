import { type NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { mintCreditToken } from "@/lib/credits"
import { rateLimit } from "@/lib/rate-limit"
import { acquireMintLock, releaseMintLock } from "@/lib/claim-lock"
import type { PackId } from "@/lib/pricing"
import { handleApiError } from "@/lib/errors"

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
		// Rate limit by IP — 5 recovery attempts per hour
		const clientIp = getClientIp(req)
		const { allowed, retryAfterMs } = await rateLimit(
			`recover:${clientIp}`,
			5,
			60 * 60 * 1000
		)

		if (!allowed) {
			const retryAfterSeconds = Math.ceil(retryAfterMs / 1000)
			return NextResponse.json(
				{ error: `Too many recovery attempts. Please try again in ${retryAfterSeconds} seconds.` },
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
		const { email, paymentIntentId } = body as { email?: string; paymentIntentId?: string }

		// Guard: both fields are required
		if (!email || typeof email !== "string") {
			return NextResponse.json(
				{ error: "Email address is required for credit recovery." },
				{ status: 400 }
			)
		}

		if (!paymentIntentId || typeof paymentIntentId !== "string") {
			return NextResponse.json(
				{ error: "Payment Intent ID is required. You can find this in your Stripe receipt email." },
				{ status: 400 }
			)
		}

		// Guard: basic email format check
		if (!email.includes("@") || !email.includes(".")) {
			return NextResponse.json(
				{ error: "Please provide a valid email address." },
				{ status: 400 }
			)
		}

		const normalizedEmail = email.trim().toLowerCase()

		// Retrieve the specific PaymentIntent from Stripe
		const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

		// Guard: payment must have succeeded
		if (paymentIntent.status !== "succeeded") {
			return NextResponse.json(
				{ error: "No completed payment found for this Payment ID." },
				{ status: 404 }
			)
		}

		// Guard: must be a credit pack purchase
		if (paymentIntent.metadata.type !== "credit_pack") {
			return NextResponse.json(
				{ error: "This payment is not a credit pack purchase." },
				{ status: 400 }
			)
		}

		// Guard: email must match the payment's customer email
		if (paymentIntent.metadata.customer_email !== normalizedEmail) {
			return NextResponse.json(
				{ error: "Email address does not match the payment record." },
				{ status: 403 }
			)
		}

		// If token was never minted (edge case: confirm endpoint wasn't called), mint it now
		// Uses the same three-phase atomic claim pattern as confirm endpoint
		const minted = paymentIntent.metadata.token_minted
		if (minted !== "true") {
			const packId = paymentIntent.metadata.pack_id as PackId
			const creditsTotal = Number(paymentIntent.metadata.credits_total) || 0

			if (!packId || !creditsTotal) {
				return NextResponse.json(
					{ error: "Incomplete purchase metadata. Please contact support." },
					{ status: 500 }
				)
			}

			// Phase 1: In-memory lock (catches same-instance races)
			if (!(await acquireMintLock(paymentIntentId))) {
				return NextResponse.json(
					{ error: "Credit recovery already in progress. Please wait a moment and try again." },
					{ status: 409 }
				)
			}

			try {
				// Phase 2: Atomic claim via Stripe CAS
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

				// Phase 3: Mint FIRST, then finalize (correct ordering)
				const creditToken = await mintCreditToken({
					purchaseId: claimed.id,
					email: normalizedEmail,
					packId,
					creditsTotal,
					creditsUsed: 0,
				})

				await stripe.paymentIntents.update(paymentIntentId, {
					metadata: { token_minted: "true", credit_token: creditToken },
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
				await releaseMintLock(paymentIntentId)
			}
		}

		// Token was already minted — recover from metadata
		const packId = paymentIntent.metadata.pack_id as PackId
		const creditsTotal = Number(paymentIntent.metadata.credits_total) || 0
		let creditsUsed = Math.floor(Number(paymentIntent.metadata.credits_used)) || 0

		if (!packId || !creditsTotal) {
			return NextResponse.json(
				{ error: "Incomplete purchase metadata. Please contact support." },
				{ status: 500 }
			)
		}

		// Plausibility guard: clamp corrupted metadata to prevent credit inflation
		if (creditsUsed > creditsTotal) {
			console.error(
				`[recover] Corrupted metadata for PI ${paymentIntentId}: credits_used=${creditsUsed} > credits_total=${creditsTotal}. Clamping.`
			)
			creditsUsed = creditsTotal
		}

		if (creditsUsed < 0 || creditsTotal <= 0) {
			return NextResponse.json(
				{ error: "Invalid credit metadata. Please contact support." },
				{ status: 500 }
			)
		}

		const creditToken = await mintCreditToken({
			purchaseId: paymentIntent.id,
			email: normalizedEmail,
			packId,
			creditsTotal,
			creditsUsed,
		})

		// Update Stripe metadata with fresh token for recovery consistency
		await stripe.paymentIntents.update(paymentIntentId, {
			metadata: {
				...paymentIntent.metadata,
				token_minted: "true",
				credit_token: creditToken,
			},
		})

		return NextResponse.json({
			creditToken,
			balance: {
				total: creditsTotal,
				used: creditsUsed,
				remaining: creditsTotal - creditsUsed,
			},
		})
	} catch (error) {
		return handleApiError(error, "Credit recovery")
	}
}
