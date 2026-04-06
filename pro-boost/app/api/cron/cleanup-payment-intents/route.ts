import { NextResponse } from "next/server"
import Stripe from "stripe"

/**
 * Cron job: Cancel abandoned PaymentIntents
 *
 * Cancels PaymentIntents that are still in "requires_payment_method" state
 * after 1 hour, freeing up any held capacity.
 *
 * Secured via CRON_SECRET header verification.
 * Called hourly by Vercel Cron.
 */
export async function GET(req: Request) {
	// Verify cron secret to prevent unauthorized access
	const authHeader = req.headers.get("authorization")
	if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
	}

	const stripe = process.env.STRIPE_SECRET_KEY
		? new Stripe(process.env.STRIPE_SECRET_KEY, {
				apiVersion: "2025-08-27.basil",
			})
		: null

	if (!stripe) {
		return NextResponse.json({ error: "Stripe not configured" }, { status: 500 })
	}

	try {
		const oneHourAgo = Math.floor(Date.now() / 1000) - 3600
		let cancelledCount = 0
		let hasMore = true
		let startingAfter: string | undefined

		while (hasMore) {
			const paymentIntents = await stripe.paymentIntents.list({
				status: "requires_payment_method",
				created: { lt: oneHourAgo },
				limit: 100,
				...(startingAfter && { starting_after: startingAfter }),
			})

			for (const pi of paymentIntents.data) {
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

		console.log(`[Cron] Cancelled ${cancelledCount} abandoned PaymentIntents`)
		return NextResponse.json({
			success: true,
			cancelled: cancelledCount,
		})
	} catch (error) {
		console.error("[Cron] Cleanup failed:", error)
		return NextResponse.json(
			{ error: "Cleanup failed" },
			{ status: 500 }
		)
	}
}
