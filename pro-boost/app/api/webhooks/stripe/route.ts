import { NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { mintCreditToken } from "@/lib/credits"
import { acquireMintLock, releaseMintLock } from "@/lib/claim-lock"
import type { PackId } from "@/lib/pricing"

const stripe = process.env.STRIPE_SECRET_KEY
	? new Stripe(process.env.STRIPE_SECRET_KEY, {
			apiVersion: "2025-08-27.basil",
		})
	: null

export async function POST(req: NextRequest) {
	try {
		// Read raw body for signature verification
		const body = await req.text()
		const signature = req.headers.get("stripe-signature")

		// Guard: Stripe must be configured
		if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
			return NextResponse.json(
				{ error: "Webhook processing is not configured" },
				{ status: 500 }
			)
		}

		// Guard: Signature header is required
		if (!signature) {
			return NextResponse.json(
				{ error: "Missing stripe-signature header" },
				{ status: 400 }
			)
		}

		// Verify webhook signature
		let event: Stripe.Event
		try {
			event = stripe.webhooks.constructEvent(
				body,
				signature,
				process.env.STRIPE_WEBHOOK_SECRET
			)
		} catch {
			return NextResponse.json(
				{ error: "Webhook signature verification failed" },
				{ status: 400 }
			)
		}

		// Route by event type
		switch (event.type) {
			case "payment_intent.succeeded": {
				const paymentIntent = event.data.object as Stripe.PaymentIntent

				// Guard: only process credit pack purchases
				if (paymentIntent.metadata.type !== "credit_pack") {
					return NextResponse.json({ received: true })
				}

				const paymentIntentId = paymentIntent.id

				// === Phase 1: Fast path — already finalized? ===
				if (paymentIntent.metadata.token_minted === "true") {
					return NextResponse.json(
						{ received: true, status: "already_claimed" },
						{ status: 200 }
					)
				}

				// === Phase 2: Redis lock — prevent concurrent claims ===
				if (!(await acquireMintLock(paymentIntentId))) {
					return NextResponse.json(
						{ error: "Credit confirmation already in progress" },
						{ status: 409 }
					)
				}

				try {
					// === Phase 3: Stripe CAS — atomic compare-and-swap ===
					const claimId = crypto.randomUUID()
					await stripe.paymentIntents.update(paymentIntentId, {
						metadata: { token_minted: `claiming:${claimId}` },
					})

					const claimed = await stripe.paymentIntents.retrieve(paymentIntentId)

					// Lost the race — another instance claimed it first
					if (claimed.metadata.token_minted !== `claiming:${claimId}`) {
						return NextResponse.json(
							{ received: true, status: "already_claimed" },
							{ status: 200 }
						)
					}

					// Extract metadata from the re-read PaymentIntent
					const packId = claimed.metadata.pack_id as PackId
					const email = claimed.metadata.customer_email
					const creditsTotal = Number(claimed.metadata.credits_total)

					// Guard: required metadata must be present
					if (!packId || !email || !creditsTotal) {
						return NextResponse.json(
							{ error: "Incomplete purchase metadata" },
							{ status: 500 }
						)
					}

					// === Mint credit token (only the race winner reaches here) ===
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

					return NextResponse.json({
						received: true,
						status: "credit_token_minted",
					})
				} finally {
					await releaseMintLock(paymentIntentId)
				}
			}

			default:
				// Acknowledge all other event types
				return NextResponse.json({ received: true })
		}
	} catch (error) {
		console.error("Stripe webhook error:", error)
		return NextResponse.json(
			{ error: "Webhook handler failed" },
			{ status: 500 }
		)
	}
}
