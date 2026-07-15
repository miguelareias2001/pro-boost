import { NextResponse } from "next/server"
import { stripe } from "@/lib/stripe"
import { logError, logInfo } from "@/lib/logger"
import { safeCompare } from "@/lib/request-utils"
import { persistentKv } from "@/lib/kv"
import { sendAbandonedCartWinback } from "@/lib/email"

/**
 * Cron job: Abandoned-cart win-back + cancel stale PaymentIntents
 *
 * Two-phase, hourly:
 *   - At ~2h old: send one abandoned-cart win-back email (idempotent via KV).
 *   - At ~3h old: cancel the PaymentIntent (frees held capacity).
 *
 * The cancel window was extended from 1h → 3h so the win-back has a chance to
 * recover the sale before the intent is cancelled. Abandoned-cart emails
 * typically recover 5–15% of lost revenue.
 *
 * Secured via CRON_SECRET header verification. Called hourly by Railway Cron.
 */
const THREE_HOURS_SEC = 3 * 60 * 60
const TWO_HOURS_SEC = 2 * 60 * 60
const WINBACK_TTL_SEC = 7 * 24 * 60 * 60 // don't re-send within a week

export async function GET(req: Request) {
	// Verify cron secret to prevent unauthorized access
	const cronSecret = process.env.CRON_SECRET
	if (!cronSecret || cronSecret.length < 16) {
		return NextResponse.json({ error: "Cron not configured" }, { status: 500 })
	}
	const authHeader = req.headers.get("authorization") ?? ""
	// Constant-time comparison via shared utility (W15)
	if (!safeCompare(authHeader, `Bearer ${cronSecret}`)) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
	}

	if (!stripe) {
		logError("[cron]", "Stripe not configured — cannot cleanup PaymentIntents")
		return NextResponse.json({ error: "Stripe not configured" }, { status: 500 })
	}

	try {
		const twoHoursAgo = Math.floor(Date.now() / 1000) - TWO_HOURS_SEC
		let cancelledCount = 0
		let winbackCount = 0
		let hasMore = true
		let startingAfter: string | undefined

		while (hasMore) {
			const paymentIntents = await stripe.paymentIntents.list({
				created: { lt: twoHoursAgo },
				limit: 100,
				...(startingAfter && { starting_after: startingAfter }),
			})

			for (const pi of paymentIntents.data) {
				if (pi.status !== "requires_payment_method") {
					continue
				}
				const ageSec = Math.floor(Date.now() / 1000) - pi.created

				// Phase 1: ~2h old → send win-back (once). Idempotency via KV setnxex.
				if (
					ageSec >= TWO_HOURS_SEC &&
					pi.metadata.customer_email &&
					pi.metadata.type === "credit_pack"
				) {
					// setnxex returns true only on first set → guarantees one send.
					const first = await persistentKv.setnxex(
						`winback:${pi.id}`,
						"1",
						WINBACK_TTL_SEC,
					)
					if (first) {
						void sendAbandonedCartWinback({
							email: pi.metadata.customer_email,
							paymentIntentId: pi.id,
						}).catch(() => {})
						winbackCount++
					}
				}

				// Phase 2: ≥3h old → cancel (with 60s grace buffer).
				if (ageSec >= THREE_HOURS_SEC + 60) {
					try {
						await stripe.paymentIntents.cancel(pi.id, {
							cancellation_reason: "abandoned",
						})
						cancelledCount++
					} catch {
						// Already processed or cancelled — skip
					}
				}
			}

			hasMore = paymentIntents.has_more
			if (hasMore && paymentIntents.data.length > 0) {
				startingAfter = paymentIntents.data[paymentIntents.data.length - 1].id
			}
		}

		logInfo("[cron]", `Cancelled ${cancelledCount} abandoned PaymentIntents, sent ${winbackCount} win-back emails`)
		return NextResponse.json({
			success: true,
			cancelled: cancelledCount,
			winbacks: winbackCount,
		})
	} catch (error) {
		logError("[cron]", "Cleanup failed:", error)
		return NextResponse.json(
			{ error: "Cleanup failed" },
			{ status: 500 }
		)
	}
}
