/**
 * Shared request utilities to eliminate duplication across API routes.
 *
 * Consolidates: HTTPS detection, credit token extraction, rate-limit responses,
 * Stripe configuration guard, and rate-limit constants.
 */

import { type NextRequest, NextResponse } from "next/server"
import { rateLimit } from "./rate-limit"
import { stripe } from "./stripe"
import { getCreditCookie } from "./credit-cookie"

/** Returns true when the request is HTTPS (direct or behind a proxy). */
export function isHttpsRequest(request: Request): boolean {
	const proto = request.headers.get("x-forwarded-proto")
	if (proto) return proto === "https"
	return request.url.startsWith("https://")
}

/** Extract credit token from HttpOnly cookie or Authorization header fallback. */
export function extractCreditToken(request: NextRequest): string | null {
	return getCreditCookie(request) ?? extractBearerToken(request)
}

function extractBearerToken(request: NextRequest): string | null {
	const authHeader = request.headers.get("Authorization")
	return authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null
}

/** Rate-limit configuration — single source of truth for all limits. */
export const RATE_LIMITS = {
	paymentIntent: { max: 5, windowMs: 60_000 },
	paymentIntentEmail: { max: 3, windowMs: 300_000 },
	paymentIntentGlobal: { max: 100, windowMs: 60_000 },
	confirm: { max: 10, windowMs: 60_000 },
	recover: { max: 5, windowMs: 3_600_000 },
	// Generation isn't credit-gated per-call (only evaluation consumes a credit), so a
	// valid session could otherwise trigger unlimited AI/Puppeteer work. Cap it directly.
	generate: { max: 15, windowMs: 60_000 },
	pdf: { max: 15, windowMs: 60_000 },
} as const

/** Check rate limit and return a 429 response if exceeded, or null if allowed. */
export async function checkRateLimit(
	key: string,
	maxRequests: number,
	windowMs: number,
	errorMessage: string,
): Promise<NextResponse | null> {
	const { allowed, retryAfterMs } = await rateLimit(key, maxRequests, windowMs)
	if (!allowed) {
		const retryAfterSeconds = Math.ceil(retryAfterMs / 1000)
		return NextResponse.json(
			{ error: `${errorMessage} Please try again in ${retryAfterSeconds} seconds.` },
			{
				status: 429,
				headers: { "Retry-After": String(retryAfterSeconds) },
			},
		)
	}
	return null
}

/** Returns true when cookies should use the Secure flag.
 *  HTTPS requests always get Secure. Non-HTTPS (behind a proxy) get Secure
 *  in production but allow plain HTTP in development/test for localhost. */
export function isSecureCookieRequest(request: Request): boolean {
	return isHttpsRequest(request) || (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")
}

/** Return a 500 response if Stripe is not configured, or null if OK. */
export function requireStripe(): NextResponse | null {
	if (!stripe) {
		return NextResponse.json(
			{ error: "Payment processing is not configured. Please try again later." },
			{ status: 500 },
		)
	}
	return null
}

/** Constant-time string comparison to prevent timing attacks.
 *  Works in both Edge Runtime and Node.js (uses Web Crypto TextEncoder only).
 *  Returns false if lengths differ (length leak is acceptable per OWASP guidance). */
export function safeCompare(a: string, b: string): boolean {
	if (a.length !== b.length) return false
	const encoder = new TextEncoder()
	const bufA = encoder.encode(a)
	const bufB = encoder.encode(b)
	let result = 0
	for (let i = 0; i < bufA.length; i++) {
		result |= bufA[i] ^ bufB[i]
	}
	return result === 0
}
