/**
 * Cloudflare Turnstile CAPTCHA verification
 *
 * Verifies that the client is a real browser before processing
 * sensitive operations like payment intent creation.
 *
 * Skips verification when TURNSTILE_SECRET_KEY is not configured
 * (e.g. local development).
 */

import { logError, logWarn } from "./logger"

interface TurnstileVerifyResponse {
	success: boolean
	"error-codes"?: string[]
	challenge_ts?: string
	hostname?: string
}

/**
 * Verify a Turnstile token against Cloudflare's siteverify API.
 * Returns `true` if the token is valid, `false` otherwise.
 *
 * Returns `true` silently if TURNSTILE_SECRET_KEY is not configured
 * (graceful dev fallback).
 */
export async function verifyTurnstile(
	token: string,
	remoteip?: string
): Promise<{ success: boolean; error?: string }> {
	const secret = process.env.TURNSTILE_SECRET_KEY

	// Fail-closed: reject when not configured, unless in development mode
	if (!secret) {
		if (process.env.NODE_ENV === "development") {
			logWarn("[turnstile]", "TURNSTILE_SECRET_KEY not configured — skipping verification (dev only)")
			return { success: true }
		}
		logError("[turnstile]", "TURNSTILE_SECRET_KEY not configured in production — rejecting")
		return { success: false, error: "CAPTCHA verification is not configured. Please contact support." }
	}

	if (!token) {
		return { success: false, error: "Missing Turnstile token" }
	}

	try {
		const body = new URLSearchParams({
			secret,
			response: token,
			...(remoteip && { remoteip }),
		})

		const response = await fetch(
			"https://challenges.cloudflare.com/turnstile/v0/siteverify",
			{
				method: "POST",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body: body.toString(),
			}
		)

		const result: TurnstileVerifyResponse = await response.json()

		if (!result.success) {
			logWarn(
				"[turnstile]",
				"Verification failed",
				result["error-codes"]
			)
			return {
				success: false,
				error: "CAPTCHA verification failed. Please refresh and try again.",
			}
		}

		return { success: true }
	} catch (error) {
		logError("[turnstile]", "Verification error", error)
		return {
			success: false,
			error: "CAPTCHA verification failed. Please try again.",
		}
	}
}
