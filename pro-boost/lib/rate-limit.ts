/**
 * Persistent rate limiter for serverless environments
 *
 * Uses Railway Redis for distributed rate limiting.
 * Falls back to in-memory when KV is unavailable.
 */

import { persistentKv } from "./kv"
import { logWarn, logAudit } from "./logger"

/**
 * Sanitize rate-limit keys to prevent Redis key abuse.
 * Only alphanumeric, hyphen, underscore, period, plus, at-sign, and colon
 * allowed. Plus is kept so "user+tag@x.com" doesn't collapse into the same
 * bucket as "user_tag@x.com". Max length 200 chars to bound memory/logging.
 */
function sanitizeRateLimitKey(key: string): string {
	const sanitized = key.replace(/[^a-zA-Z0-9\-_.@:+]/g, "_")
	return sanitized.slice(0, 200)
}

export async function rateLimit(
	key: string,
	maxRequests: number,
	windowMs: number
): Promise<{ allowed: boolean; retryAfterMs: number }> {
	const now = Date.now()
	const safeKey = sanitizeRateLimitKey(key)
	const windowKey = `ratelimit:${safeKey}:${Math.floor(now / windowMs)}`

	const count = await persistentKv.increx(windowKey, Math.ceil(windowMs / 1000))

	if (count > maxRequests) {
		const retryAfterMs = windowMs - (now % windowMs)
		logAudit("[rate-limit]", "rate_limit_triggered", { key, maxRequests, windowMs })
		return { allowed: false, retryAfterMs }
	}

	return { allowed: true, retryAfterMs: 0 }
}

/**
 * Extract client IP securely, resistant to header spoofing.
 *
 * Priority:
 * 1. Rightmost IP from X-Forwarded-For chain (set by closest trusted proxy / CDN edge)
 * 2. X-Real-IP header
 * 3. Next.js connection.remoteAddress (direct connection — dev / bare-metal)
 * 4. 'unknown' fallback
 *
 * Using the RIGHTMOST IP from X-Forwarded-For prevents spoofing: an attacker
 * can prepend fake IPs, but cannot overwrite the IP appended by the trusted proxy.
 */
export function getClientIp(
	req: { headers: { get: (name: string) => string | null } },
	conn?: { remoteAddress?: string }
): string {
	// 1. Rightmost IP from X-Forwarded-For (set by closest trusted proxy / CDN edge)
	//    On Railway and most CDN deployments, this is the real client IP.
	const forwarded = req.headers.get("x-forwarded-for")
	if (forwarded) {
		const ips = forwarded.split(",").map((ip) => ip.trim()).filter(Boolean)
		if (ips.length > 0) {
			return normalizeIp(ips[ips.length - 1])
		}
	}

	// 2. X-Real-IP (common proxy header)
	const realIp = req.headers.get("x-real-ip")
	if (realIp) {
		return normalizeIp(realIp)
	}

	// 3. Direct connection address (dev / bare-metal deployments)
	if (conn?.remoteAddress) {
		return normalizeIp(conn.remoteAddress)
	}

	logWarn("[rate-limit]", "No IP headers found — rate-limit bucket will be shared")
	return "unknown"
}

/** Normalize IP: unmap IPv6-mapped IPv4, strip brackets/ports from IPv6, strip IPv4 port. Max 45 chars. */
function normalizeIp(ip: string): string {
	// 1. Unmap IPv6-mapped IPv4 FIRST (::ffff:127.0.0.1 → 127.0.0.1) — case-insensitive
	if (ip.toLowerCase().startsWith("::ffff:")) {
		ip = ip.slice(7)
	}
	// 2. Strip brackets from IPv6 notation: [::1]:8080 → ::1
	if (ip.startsWith("[")) {
		const closeBracket = ip.indexOf("]")
		if (closeBracket !== -1) {
			ip = ip.slice(1, closeBracket)
		}
	}
	// 3. Strip port if present (e.g. "1.2.3.4:8080") — safe for IPv4 after unmap
	if (ip.includes(".")) {
		ip = ip.split(":")[0]
	}
	// 4. Bound length to prevent abnormally long addresses (IPv6 max is 45 chars, but truncate malformed)
	return ip.slice(0, 45)
}
