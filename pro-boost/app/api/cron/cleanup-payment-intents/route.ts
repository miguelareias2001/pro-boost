import { NextResponse } from "next/server"
import { stripe } from "@/lib/stripe"
import { logError, logInfo } from "@/lib/logger"
import { safeCompare } from "@/lib/request-utils"

/**
 * Cron job: Cancel abandoned PaymentIntents
 *
 * Cancels PaymentIntents that are still in "requires_payment_method" state
 * after 1 hour, freeing up any held capacity.
 *
 * Secured via CRON_SECRET header verification.
 * Called hourly by Railway Cron.
 */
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
		const oneHourAgo = Math.floor(Date.now() / 1000) - 3600
		let cancelledCount = 0
		let hasMore = true
		let startingAfter: string | undefined

		while (hasMore) {
			const paymentIntents = await stripe.paymentIntents.list({
				created: { lt: oneHourAgo },
				limit: 100,
				...(startingAfter && { starting_after: startingAfter }),
			})

			for (const pi of paymentIntents.data) {
				if (pi.status !== "requires_payment_method") {
					continue
				}

				try {
					await stripe.paymentIntents.cancel(pi.id, {
						cancellation_reason: "abandoned",
					})
					cancelledCount++
				} catch {
					// Already processed or cancelled — skip
				}
			}

			hasMore = paymentIntents.has_more
			if (hasMore && paymentIntents.data.length > 0) {
				startingAfter = paymentIntents.data[paymentIntents.data.length - 1].id
			}
		}

		logInfo("[cron]", `Cancelled ${cancelledCount} abandoned PaymentIntents`)
		return NextResponse.json({
			success: true,
			cancelled: cancelledCount,
		})
	} catch (error) {
		logError("[cron]", "Cleanup failed:", error)
		return NextResponse.json(
			{ error: "Cleanup failed" },
			{ status: 500 }
		)
	}
}
