/**
 * Persistent rate limiter for serverless environments
 *
 * Uses Vercel KV (Redis) for distributed rate limiting.
 * Falls back to in-memory when KV is unavailable.
 */

import { persistentKv } from "./kv"
import { logWarn, logAudit } from "./logger"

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
	//    On Vercel and most CDN deployments, this is the real client IP.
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

/** Normalize IP: unmap IPv6-mapped IPv4, then strip port */
function normalizeIp(ip: string): string {
	// 1. Unmap IPv6-mapped IPv4 FIRST (::ffff:127.0.0.1 → 127.0.0.1)
	if (ip.startsWith("::ffff:")) {
		ip = ip.slice(7)
	}
	// 2. Strip port if present (e.g. "1.2.3.4:8080") — safe now, no ::ffff: prefix
	if (ip.includes(".")) {
		ip = ip.split(":")[0]
	}
	return ip
}
