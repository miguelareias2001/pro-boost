import { type NextRequest, NextResponse, connection } from "next/server"
import { getPackPriceInCents, type PackId, CREDIT_PACKS } from "@/lib/pricing"
import { rateLimit, getClientIp } from "@/lib/rate-limit"
import { handleApiError } from "@/lib/errors"
import { verifyTurnstile } from "@/lib/turnstile"
import { validateEmail } from "@/lib/validate-email"
import { stripe } from "@/lib/stripe"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { logInfo, logWarn, logAudit } from "@/lib/logger"

export async function POST(req: NextRequest) {
	try {
		// CSRF validation (was previously in Edge middleware)
		const csrfResult = validateCsrfRequest(req)
		if (!csrfResult.valid) {
			return NextResponse.json({ error: csrfResult.error }, { status: 403 })
		}

		// Verify Turnstile CAPTCHA (skip if not configured — dev mode)
		const turnstileToken = req.headers.get("x-turnstile-token")
		const turnstileResult = await verifyTurnstile(
			turnstileToken || "",
			getClientIp(req, { remoteAddress: (connection as any)?.remoteAddress })
		)

		if (!turnstileResult.success) {
			logWarn("[payment-intent]", "Turnstile verification failed")
			return NextResponse.json(
				{ error: turnstileResult.error },
				{ status: 400 }
			)
		}

		// Rate limit by IP — 5 payment attempts per minute
		const clientIp = getClientIp(req, { remoteAddress: (connection as any)?.remoteAddress })
		const { allowed, retryAfterMs } = await rateLimit(
			`payment-intent:${clientIp}`,
			5,
			60 * 1000
		)

		if (!allowed) {
			const retryAfterSeconds = Math.ceil(retryAfterMs / 1000)
			logWarn("[payment-intent]", "Rate limited by IP", { clientIp })
			return NextResponse.json(
				{ error: `Too many payment attempts. Please try again in ${retryAfterSeconds} seconds.` },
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

		// Parse and validate request body
		const body = await req.json()
		const { packId, email, fullName, termsAccepted, withdrawalWaived } = body as {
			packId: string; email?: string; fullName?: string;
			termsAccepted?: boolean; withdrawalWaived?: boolean;
		}

		// Guard: required fields
		if (!packId || !fullName) {
			return NextResponse.json(
				{ error: "Missing required fields: packId and fullName are required." },
				{ status: 400 }
			)
		}

		// Guard: valid email format
		const emailCheck = validateEmail(email)
		if (!emailCheck.valid) {
			return NextResponse.json(
				{ error: emailCheck.error || "Invalid email address." },
				{ status: 400 }
			)
		}
		const validatedEmail = emailCheck.normalized

		// Guard: valid pack
		if (!(packId in CREDIT_PACKS)) {
			return NextResponse.json(
				{ error: "Invalid credit pack selected. Please choose a valid option." },
				{ status: 400 }
			)
		}

		// Rate limit by email — 3 payment attempts per email per 5 minutes
		const emailRateLimit = await rateLimit(
			`payment-intent-email:${validatedEmail}`,
			3,
			5 * 60 * 1000
		)

		if (!emailRateLimit.allowed) {
			const retryAfterSeconds = Math.ceil(emailRateLimit.retryAfterMs / 1000)
			logWarn("[payment-intent]", "Rate limited by email", { validatedEmail })
			return NextResponse.json(
				{ error: `Too many payment attempts for this email. Please try again in ${retryAfterSeconds} seconds.` },
				{
					status: 429,
					headers: { "Retry-After": String(retryAfterSeconds) },
				}
			)
		}

		// Global rate limit — 100 payment intents per minute across all users
		const globalRateLimit = await rateLimit(
			"payment-intent:global",
			100,
			60 * 1000
		)

		if (!globalRateLimit.allowed) {
			logWarn("[payment-intent]", "Global rate limit hit")
			return NextResponse.json(
				{ error: "Service is experiencing high demand. Please try again in a moment." },
				{ status: 429 }
			)
		}

		const validPackId = packId as PackId
		const pack = CREDIT_PACKS[validPackId]
		const expectedAmount = getPackPriceInCents(validPackId)
		logInfo("[payment-intent]", "Creating payment intent", { packId: validPackId, amount: expectedAmount })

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
				customer_email: validatedEmail,
				customer_name: fullName,
				terms_accepted: termsAccepted ? "true" : "false",
				withdrawal_waived: withdrawalWaived ? "true" : "false",
			},
		})

		logInfo("[payment-intent]", "Payment intent created", { paymentIntentId: paymentIntent.id, amount: expectedAmount, packId: validPackId })
		logAudit("[payment-intent]", "payment_intent_created", { paymentIntentId: paymentIntent.id, packId: validPackId, amount: expectedAmount })

		return NextResponse.json({
			clientSecret: paymentIntent.client_secret,
			paymentIntentId: paymentIntent.id,
		})
	} catch (error) {
		return handleApiError(error, "Payment intent creation")
	}
}
