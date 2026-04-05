import { type NextRequest, NextResponse } from "next/server"
import { getCreditBalance, verifyCreditToken } from "@/lib/credits"
import { getStripeCreditsUsed } from "@/lib/stripe-credits"
import { handleApiError } from "@/lib/errors"

export async function GET(req: NextRequest) {
	try {
		const authHeader = req.headers.get("Authorization")

		// Guard: Bearer token required
		if (!authHeader?.startsWith("Bearer ")) {
			return NextResponse.json(
				{ error: "Authorization token required. Provide a Bearer token in the Authorization header." },
				{ status: 401 }
			)
		}

		const token = authHeader.substring(7)
		const payload = await verifyCreditToken(token)

		// Read JWT-based balance
		let creditsUsed = payload.creditsUsed
		const creditsTotal = payload.creditsTotal

		// Cross-check with Stripe (authoritative source of truth)
		const stripeCreditsUsed = await getStripeCreditsUsed(payload.purchaseId)
		if (stripeCreditsUsed !== null && stripeCreditsUsed > creditsUsed) {
			console.warn(
				`[balance] Stripe credits_used (${stripeCreditsUsed}) > JWT credits_used (${creditsUsed}) for PI ${payload.purchaseId}. Using Stripe count.`
			)
			creditsUsed = stripeCreditsUsed
		}

		return NextResponse.json({
			total: creditsTotal,
			used: creditsUsed,
			remaining: creditsTotal - creditsUsed,
		})
	} catch (error) {
		return handleApiError(error, "Balance check")
	}
}
