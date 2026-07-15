import { type NextRequest, NextResponse } from "next/server"
import { mintCreditToken } from "@/lib/credits"
import { getClientIp } from "@/lib/rate-limit"
import { acquireMintLock, releaseMintLock } from "@/lib/claim-lock"
import type { PackId } from "@/lib/pricing"
import { handleApiError } from "@/lib/errors"
import { validateEmail } from "@/lib/validate-email"
import { stripe } from "@/lib/stripe"
import { setCreditCookie } from "@/lib/credit-cookie"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { logError, logInfo, logWarn, logAudit } from "@/lib/logger"
import { checkRateLimit, requireStripe, RATE_LIMITS } from "@/lib/request-utils"
import { atomicStripeClaim, recoverCreditsByEmail } from "@/lib/stripe-credits"
import { issueRecoveryOtp, consumeRecoveryOtp } from "@/lib/recovery-otp"
import { sendRecoveryOtpEmail, isEmailConfigured } from "@/lib/email"

export async function POST(req: NextRequest) {
	try {
		// CSRF validation (was previously in Edge middleware)
		const csrfResult = validateCsrfRequest(req)
		if (!csrfResult.valid) {
			return NextResponse.json({ error: csrfResult.error }, { status: 403 })
		}

		// Rate limit by IP
		const clientIp = getClientIp(req)
		const rateLimitResponse = await checkRateLimit(
			`recover:${clientIp}`,
			RATE_LIMITS.recover.max,
			RATE_LIMITS.recover.windowMs,
			"Too many recovery attempts.",
		)
		if (rateLimitResponse) {
			logWarn("[recover]", "Rate limited", { clientIp })
			return rateLimitResponse
		}

		// Guard: Stripe must be configured
		const stripeResponse = requireStripe()
		if (stripeResponse) return stripeResponse

		const body = await req.json()
		const { email, paymentIntentId, action, otp } = body as {
			email?: string
			paymentIntentId?: string
			action?: "send_code" | "verify"
			otp?: string
		}

		// Guard: valid email format
		const emailCheck = validateEmail(email)
		if (!emailCheck.valid) {
			return NextResponse.json(
				{ error: emailCheck.error || "A valid email address is required." },
				{ status: 400 }
			)
		}
		const normalizedEmail = emailCheck.normalized

		// --- Email-only recovery path (OTP-gated) ---
		// Email alone is not proof of ownership, so this path requires a one-time
		// code mailed to the address. The Payment-ID path proves ownership via the
		// PI's own metadata email-match and needs no OTP.
		if (!paymentIntentId || typeof paymentIntentId !== "string") {
			if (action !== "send_code" && action !== "verify") {
				return NextResponse.json(
					{ error: "Email-only recovery requires a verification code.", otpRequired: true },
					{ status: 400 },
				)
			}

			if (action === "send_code") {
				// Per-email send limit curbs OTP spam and email enumeration. Sends only —
				// verify is bounded by OTP_MAX_ATTEMPTS inside consumeRecoveryOtp, so a
				// user fat-fingering the code can't lock themselves out for an hour.
				const sendRateLimit = await checkRateLimit(
					`recover:send:${normalizedEmail}`,
					3,
					60 * 60 * 1000,
					"Too many recovery attempts. Please try again later or use your Payment ID.",
				)
				if (sendRateLimit) {
					logWarn("[recover]", "Email recovery send rate limited", { normalizedEmail })
					return sendRateLimit
				}

				logInfo("[recover]", "Recovery OTP requested", { normalizedEmail })
				const code = await issueRecoveryOtp(normalizedEmail)
				const sent = await sendRecoveryOtpEmail({ email: normalizedEmail, code })

				if (!sent) {
					// Prod without SMTP: fail-closed. Dev without SMTP: surface the code
					// so the founder can still exercise the flow end-to-end.
					if (process.env.NODE_ENV === "development" && !isEmailConfigured()) {
						logWarn("[recover]", "SMTP unconfigured in dev — returning OTP in response", { normalizedEmail })
						return NextResponse.json({ otpRequired: true, devCode: code })
					}
					return NextResponse.json(
						{ error: "Couldn't send the recovery code. Please use your Payment ID or contact support." },
						{ status: 503 },
					)
				}

				return NextResponse.json({ otpRequired: true })
			}

			// action === "verify"
			if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
				return NextResponse.json(
					{ error: "Enter the 6-digit code sent to your email." },
					{ status: 400 },
				)
			}

			// Verify + consume the OTP BEFORE touching Stripe. Gating the Stripe scan
			// behind proof of inbox control closes the 404-vs-400 enumeration oracle
			// (a wrong/absent code can no longer reveal whether an email has
			// purchases) and stops each junk-OTP request from amplifying into an
			// unauthenticated recoverCreditsByEmail scan. Wrong-OTP retries stay
			// bounded by OTP_MAX_ATTEMPTS.
			if (!(await consumeRecoveryOtp(normalizedEmail, otp))) {
				logWarn("[recover]", "Recovery OTP verification failed", { normalizedEmail })
				return NextResponse.json(
					{ error: "Invalid or expired code. Request a new one and try again." },
					{ status: 400 },
				)
			}

			const records = await recoverCreditsByEmail(normalizedEmail)
			if (records.length === 0) {
				return NextResponse.json(
					{
						error:
							"No completed credit-pack purchases found for this email. Check the address or enter your Payment ID (pi_…) from the Stripe receipt.",
					},
					{ status: 404 },
				)
			}

			logInfo("[recover]", "Email-only recovery requested (OTP verified)", { normalizedEmail })

			// Pick the purchase with the most remaining credits (most useful to the
			// user right now). Records are already sorted newest-first as a tiebreak.
			const best = records.reduce((acc, r) => {
				const rem = r.creditsTotal - r.creditsUsed
				const accRem = acc.creditsTotal - acc.creditsUsed
				return rem > accRem ? r : acc
			}, records[0])

			const creditsTotal = best.creditsTotal
			let creditsUsed = best.creditsUsed
			// Plausibility clamp (same guard as the PI path).
			if (creditsUsed > creditsTotal) creditsUsed = creditsTotal
			if (creditsUsed < 0 || creditsTotal <= 0) {
				return NextResponse.json(
					{ error: "Invalid credit metadata. Please contact support." },
					{ status: 500 },
				)
			}

			const creditToken = await mintCreditToken({
				purchaseId: best.paymentIntentId,
				email: normalizedEmail,
				packId: best.packId as PackId,
				creditsTotal,
				creditsUsed,
			})

			logAudit("[recover]", "credits_recovered_by_email", {
				paymentIntentId: best.paymentIntentId,
				creditsTotal,
				creditsUsed,
				totalPurchasesFound: records.length,
			})

			const response = NextResponse.json({
				balance: {
					total: creditsTotal,
					used: creditsUsed,
					remaining: creditsTotal - creditsUsed,
				},
				recovered: false,
				additionalPurchases: records.length > 1 ? records.length - 1 : 0,
			})
			setCreditCookie(req, response, creditToken)
			return response
		}

		logInfo("[recover]", "Credit recovery requested", { paymentIntentId })

		// Retrieve the specific PaymentIntent from Stripe
		const paymentIntent = await stripe!.paymentIntents.retrieve(paymentIntentId)

		// Guard: payment must have succeeded
		if (paymentIntent.status !== "succeeded") {
			logWarn("[recover]", "Payment not succeeded", { paymentIntentId, status: paymentIntent.status })
			return NextResponse.json(
				{ error: "No completed payment found for this Payment ID." },
				{ status: 404 }
			)
		}

		// Guard: must be a credit pack purchase
		if (paymentIntent.metadata.type !== "credit_pack") {
			logWarn("[recover]", "Not a credit pack payment", { paymentIntentId, type: paymentIntent.metadata.type })
			return NextResponse.json(
				{ error: "This payment is not a credit pack purchase." },
				{ status: 400 }
			)
		}

		// Guard: email must match the payment's customer email
		if (paymentIntent.metadata.customer_email !== normalizedEmail) {
			logWarn("[recover]", "Email mismatch", { paymentIntentId })
			return NextResponse.json(
				{ error: "Email address does not match the payment record." },
				{ status: 403 }
			)
		}

		// If token was never minted (edge case: confirm endpoint wasn't called), mint it now
		const minted = paymentIntent.metadata.token_minted
		const wasStuck = minted?.startsWith("claiming:")
		if (minted !== "true") {
			logInfo("[recover]", "Token not minted — minting via recovery", { paymentIntentId, wasStuck })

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
				const claim = await atomicStripeClaim(paymentIntentId)

				if (!claim.won) {
					return NextResponse.json(
						{ error: "Credits already claimed for this purchase." },
						{ status: 409 }
					)
				}

				// Phase 3: Mint FIRST, then finalize (correct ordering)
				const claimed = claim.paymentIntent!
				const creditToken = await mintCreditToken({
					purchaseId: claimed.id,
					email: normalizedEmail,
					packId,
					creditsTotal,
					creditsUsed: 0,
				})

				await stripe!.paymentIntents.update(paymentIntentId, {
					metadata: { token_minted: "true", credit_token: creditToken },
				})

				logAudit("[recover]", "credits_recovered_mint", { paymentIntentId, packId, creditsTotal, wasStuck })

				const response = NextResponse.json({
					balance: {
						total: creditsTotal,
						used: 0,
						remaining: creditsTotal,
					},
					recovered: wasStuck === true,
				})
				setCreditCookie(req, response, creditToken)
				return response
			} finally {
				await releaseMintLock(paymentIntentId)
			}
		}

		// Token was already minted — recover from metadata
		logInfo("[recover]", "Token already minted — recovering from metadata", { paymentIntentId })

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
			logError(
				"[recover]",
				`Corrupted metadata for PI ${paymentIntentId}: credits_used=${creditsUsed} > credits_total=${creditsTotal}. Clamping.`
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

		// Don't spread existing metadata — Stripe merges, so a stale credits_used
		// could revert a concurrent useCredit() (double-spend window).
		await stripe!.paymentIntents.update(paymentIntentId, {
			metadata: {
				token_minted: "true",
				credit_token: creditToken,
			},
		})

		logAudit("[recover]", "credits_recovered_metadata", { paymentIntentId, packId, creditsTotal, creditsUsed })

		const response = NextResponse.json({
			balance: {
				total: creditsTotal,
				used: creditsUsed,
				remaining: creditsTotal - creditsUsed,
			},
			recovered: false,
		})
		setCreditCookie(req, response, creditToken)
		return response
	} catch (error) {
		return handleApiError(error, "Credit recovery")
	}
}
