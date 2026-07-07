import { type NextRequest, NextResponse } from "next/server"
import { getPackPriceInCents, type PackId, CREDIT_PACKS } from "@/lib/pricing"
import { getClientIp } from "@/lib/rate-limit"
import { handleApiError } from "@/lib/errors"
import { verifyTurnstile } from "@/lib/turnstile"
import { validateEmail } from "@/lib/validate-email"
import { stripe } from "@/lib/stripe"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { logInfo, logWarn, logAudit } from "@/lib/logger"
import { checkRateLimit, RATE_LIMITS, requireStripe } from "@/lib/request-utils"

export async function POST(req: NextRequest) {
	try {
		// CSRF validation (was previously in Edge middleware)
		const csrfResult = validateCsrfRequest(req)
		if (!csrfResult.valid) {
			return NextResponse.json({ error: csrfResult.error }, { status: 403 })
		}

		// Verify Turnstile CAPTCHA (skip if not configured — dev mode)
		const turnstileToken = req.headers.get("x-turnstile-token")
		const clientIp = getClientIp(req)
		const turnstileResult = await verifyTurnstile(
			turnstileToken || "",
			clientIp
		)

		if (!turnstileResult.success) {
			logWarn("[payment-intent]", "Turnstile verification failed")
			return NextResponse.json(
				{ error: turnstileResult.error },
				{ status: 400 }
			)
		}

		// Rate limit by IP
		const rateLimitResponse = await checkRateLimit(
			`payment-intent:${clientIp}`,
			RATE_LIMITS.paymentIntent.max,
			RATE_LIMITS.paymentIntent.windowMs,
			"Too many payment attempts.",
		)
		if (rateLimitResponse) {
			logWarn("[payment-intent]", "Rate limited by IP", { clientIp })
			return rateLimitResponse
		}

		// Guard: Stripe must be configured
		const stripeGuard = requireStripe()
		if (stripeGuard) return stripeGuard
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

		// W21: fullName length limit
		if (fullName.length > 200) {
			return NextResponse.json(
				{ error: "Full name is too long. Maximum 200 characters." },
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

		// Guard: valid pack (hasOwnProperty prevents prototype pollution)
		if (!Object.prototype.hasOwnProperty.call(CREDIT_PACKS, packId)) {
			return NextResponse.json(
				{ error: "Invalid credit pack selected. Please choose a valid option." },
				{ status: 400 }
			)
		}

		// Rate limit by email
		const emailRateLimitResponse = await checkRateLimit(
			`payment-intent-email:${validatedEmail}`,
			RATE_LIMITS.paymentIntentEmail.max,
			RATE_LIMITS.paymentIntentEmail.windowMs,
			"Too many payment attempts for this email.",
		)
		if (emailRateLimitResponse) {
			logWarn("[payment-intent]", "Rate limited by email", { validatedEmail })
			return emailRateLimitResponse
		}

		// Global rate limit
		const globalRateLimitResponse = await checkRateLimit(
			"payment-intent:global",
			RATE_LIMITS.paymentIntentGlobal.max,
			RATE_LIMITS.paymentIntentGlobal.windowMs,
			"Service is experiencing high demand.",
		)
		if (globalRateLimitResponse) {
			logWarn("[payment-intent]", "Global rate limit hit")
			return globalRateLimitResponse
		}

		const validPackId = packId as PackId
		const pack = CREDIT_PACKS[validPackId]
		const expectedAmount = getPackPriceInCents(validPackId)
		logInfo("[payment-intent]", "Creating payment intent", { packId: validPackId, amount: expectedAmount })

		// Create Stripe PaymentIntent with credit metadata
		// NO JWT is minted here — token is minted only after payment is confirmed
		const paymentIntent = await stripe!.paymentIntents.create({
			amount: expectedAmount,
			currency: "eur",
			receipt_email: validatedEmail,
			description: `Pro Boost ${pack.label} Pack — ${pack.credits} credit${pack.credits !== 1 ? "s" : ""}`,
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
