import { type NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { getPackPriceInCents, type PackId, CREDIT_PACKS } from "@/lib/pricing"
import { handleApiError } from "@/lib/errors"

const stripe = process.env.STRIPE_SECRET_KEY
	? new Stripe(process.env.STRIPE_SECRET_KEY, {
			apiVersion: "2025-08-27.basil",
		})
	: null

export async function POST(req: NextRequest) {
	try {
		// Guard: Stripe must be configured
		if (!stripe) {
			return NextResponse.json(
				{ error: "Payment processing is not configured. Please try again later." },
				{ status: 500 }
			)
		}

		// Parse and validate request body
		const body = await req.json()
		const { packId, email, fullName } = body as { packId: string; email?: string; fullName?: string }

		// Guard: required fields
		if (!packId || !email || !fullName) {
			return NextResponse.json(
				{ error: "Missing required fields: packId, email, and fullName are required." },
				{ status: 400 }
			)
		}

		// Guard: valid pack
		if (!(packId in CREDIT_PACKS)) {
			return NextResponse.json(
				{ error: `Invalid credit pack: "${packId}". Available packs: ${Object.keys(CREDIT_PACKS).join(", ")}` },
				{ status: 400 }
			)
		}

		const validPackId = packId as PackId
		const pack = CREDIT_PACKS[validPackId]
		const expectedAmount = getPackPriceInCents(validPackId)

		// Create Stripe PaymentIntent with credit metadata
		// NO JWT is minted here — token is minted only after payment is confirmed
		const paymentIntent = await stripe.paymentIntents.create({
			amount: expectedAmount,
			currency: "eur",
			metadata: {
				type: "credit_pack",
				pack_id: validPackId,
				credits_total: String(pack.credits),
				credits_used: "0",
				customer_email: email,
				customer_name: fullName,
			},
		})

		return NextResponse.json({
			clientSecret: paymentIntent.client_secret,
			paymentIntentId: paymentIntent.id,
		})
	} catch (error) {
		return handleApiError(error, "Payment intent creation")
	}
}
