/**
 * Persistent rate limiter for serverless environments
 *
 * Uses Vercel KV (Redis) for distributed rate limiting.
 * Falls back to in-memory when KV is unavailable.
 */

import { persistentKv } from "./kv"

export async function rateLimit(
	key: string,
	maxRequests: number,
	windowMs: number
): Promise<{ allowed: boolean; retryAfterMs: number }> {
	const now = Date.now()
	const windowKey = `ratelimit:${key}:${Math.floor(now / windowMs)}`

	const count = await persistentKv.incr(windowKey)

	// Set expiry on first request in this window
	if (count === 1) {
		await persistentKv.expire(windowKey, Math.ceil(windowMs / 1000))
	}

	if (count > maxRequests) {
		const retryAfterMs = windowMs - (now % windowMs)
		return { allowed: false, retryAfterMs }
	}

	return { allowed: true, retryAfterMs: 0 }
}
