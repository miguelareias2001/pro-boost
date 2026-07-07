import { NextRequest, NextResponse } from "next/server"
import type Stripe from "stripe"
import { mintCreditToken } from "@/lib/credits"
import { sendCreditsDeliveredEmail } from "@/lib/email"
import { acquireMintLock, releaseMintLock } from "@/lib/claim-lock"
import type { PackId } from "@/lib/pricing"
import { stripe } from "@/lib/stripe"
import { persistentKv, isKvDegraded } from "@/lib/kv"
import { atomicStripeClaim } from "@/lib/stripe-credits"
import { logError, logInfo, logWarn, logAudit } from "@/lib/logger"

export async function POST(req: NextRequest) {
	try {
		// Read raw body for signature verification
		const body = await req.text()

		// Reject oversized payloads (W14)
		const MAX_BODY_SIZE = 512 * 1024
		if (Buffer.byteLength(body, "utf8") > MAX_BODY_SIZE) {
			return NextResponse.json({ error: "Request too large" }, { status: 413 })
		}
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
			logWarn("[stripe-webhook]", "Missing stripe-signature header")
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
			logWarn("[stripe-webhook]", "Webhook signature verification failed")
			return NextResponse.json(
				{ error: "Webhook signature verification failed" },
				{ status: 400 }
			)
		}

		logInfo("[stripe-webhook]", "Webhook received", { eventType: event.type })

		// Idempotency: prevent duplicate webhook processing (W8)
		const eventIdKey = `webhook:event:${event.id}`
		if (isKvDegraded()) {
			logWarn("[stripe-webhook]", "KV degraded — webhook idempotency non-functional, duplicate processing possible", { eventId: event.id })
		}
		const isNew = await persistentKv.setnxex(eventIdKey, "processed", 259_200)
		if (!isNew) {
			return NextResponse.json({ received: true, status: "duplicate" })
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
				logInfo("[stripe-webhook]", "Processing payment_intent.succeeded", { paymentIntentId })

				// === Phase 1: Fast path — already finalized? ===
				if (paymentIntent.metadata.token_minted === "true") {
					logInfo("[stripe-webhook]", "Already finalized", { paymentIntentId })
					return NextResponse.json(
						{ received: true, status: "already_claimed" },
						{ status: 200 }
					)
				}

				// === Phase 2: Redis lock — prevent concurrent claims ===
				if (!(await acquireMintLock(paymentIntentId))) {
					logWarn("[stripe-webhook]", "Lock contention", { paymentIntentId })
					return NextResponse.json(
						{ error: "Credit confirmation already in progress" },
						{ status: 409 }
					)
				}

				try {
					// === Phase 3: Atomic CAS claim (shared with confirm/recover routes) ===
					const claim = await atomicStripeClaim(paymentIntentId)

					if (!claim.won) {
						logWarn("[stripe-webhook]", "CAS race detected", { paymentIntentId })
						return NextResponse.json(
							{ received: true, status: "already_claimed" },
							{ status: 200 }
						)
					}

					// Extract metadata from the claimed PaymentIntent
					const claimed = claim.paymentIntent!
					const packId = claimed.metadata.pack_id as PackId
					const email = claimed.metadata.customer_email
					const creditsTotal = Number(claimed.metadata.credits_total)

					// Guard: required metadata must be present
					if (!packId || !email || !creditsTotal) {
						logWarn("[stripe-webhook]", "Incomplete metadata", { paymentIntentId, packId: !!packId, email: !!email, creditsTotal })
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
					// Preserve existing metadata (type, pack_id, customer_email, credits_total) for credit recovery
					await stripe.paymentIntents.update(paymentIntentId, {
						metadata: { ...claimed.metadata, token_minted: "true", credit_token: creditToken },
					})

					logAudit("[stripe-webhook]", "credit_token_minted", { paymentIntentId, packId, creditsTotal })
					logInfo("[stripe-webhook]", "Credit token minted via webhook", { paymentIntentId })

					// Fire-and-forget transactional email (no-ops if Zoho SMTP unset).
					// Never await — a slow SMTP must not hold up the webhook response.
					void sendCreditsDeliveredEmail({ email, creditsTotal, packId }).catch(() => {})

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
		logError("[stripe-webhook]", "Webhook handler failed:", error)
		return NextResponse.json(
			{ error: "Webhook handler failed" },
			{ status: 500 }
		)
	}
}
