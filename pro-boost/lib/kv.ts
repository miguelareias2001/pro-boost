/**
 * Railway Redis client wrapper with circuit-breaker fallback
 *
 * Provides persistent state storage for serverless environments.
 * Falls back to in-memory Maps when Redis is unavailable (dev or outage).
 */

import Redis from "ioredis"
import { logWarn, logError } from "./logger"

/** Track whether Redis is available */
let redisAvailable: boolean | null = null
let lastCheck = 0
const CHECK_INTERVAL = 30_000 // re-check every 30s

/** Singleton Redis client */
let redisClient: Redis | null = null

function getRedis(): Redis {
	if (!redisClient) {
		const url = process.env.REDIS_URL
		if (!url) {
			throw new Error("REDIS_URL not set — Railway Redis plugin required")
		}
		redisClient = new Redis(url, {
			maxRetriesPerRequest: 3,
			retryStrategy: (times) => Math.min(times * 50, 2000),
			enableReadyCheck: true,
		})

		redisClient.on("error", (err) => {
			logError("[kv]", "Redis connection error", { message: err.message })
		})
	}
	return redisClient
}

async function isRedisAvailable(): Promise<boolean> {
	const now = Date.now()
	if (redisAvailable !== null && now - lastCheck < CHECK_INTERVAL) {
		return redisAvailable
	}

	try {
		await getRedis().ping()
		redisAvailable = true
	} catch {
		redisAvailable = false
		logWarn("[kv]", "Unavailable — using in-memory fallback. State will NOT persist across instances.")
	}
	lastCheck = now
	return redisAvailable
}

/**
 * In-memory fallback stores.
 *
 * ⚠️ SECURITY TRADE-OFF: When Redis is unavailable, the in-memory fallback
 * is per-process — each serverless instance maintains its own isolated Map.
 * This means token deduplication (consumed-tokens) and rate limiting are
 * only effective within a single instance. Cross-instance replay attacks
 * and rate limit bypasses become possible during Redis outages.
 *
 * This is an accepted trade-off: graceful degradation (app stays functional)
 * is preferred over hard failure (all requests rejected). The Redis circuit
 * breaker re-checks availability every 30 seconds and recovers automatically.
 */
const memoryFallback = new Map<string, { value: string; expiresAt?: number }>()

/** Clean up expired in-memory fallback entries */
function cleanupMemory() {
	const now = Date.now()
	for (const [key, entry] of memoryFallback) {
		if (entry.expiresAt && now > entry.expiresAt) {
			memoryFallback.delete(key)
		}
	}
}

export const persistentKv = {
	/** Atomic increment — returns the new value */
	async incr(key: string): Promise<number> {
		if (await isRedisAvailable()) {
			return getRedis().incr(key) as Promise<number>
		}
		// Fallback: in-memory increment
		cleanupMemory()
		const current = Number(memoryFallback.get(key)?.value ?? "0")
		const next = current + 1
		memoryFallback.set(key, { value: String(next), ...memoryFallback.get(key) })
		return next
	},

	/** Set expiry on a key (seconds) */
	async expire(key: string, seconds: number): Promise<boolean> {
		if (await isRedisAvailable()) {
			const result = await getRedis().expire(key, seconds)
			return result === 1
		}
		// Fallback: track expiry in memory
		const entry = memoryFallback.get(key)
		if (entry) {
			entry.expiresAt = Date.now() + seconds * 1000
		}
		return true
	},

	/** Set if not exists — returns true if set, false if already existed */
	async setnx(key: string, value: string): Promise<boolean> {
		if (await isRedisAvailable()) {
			const result = await getRedis().set(key, value, "NX")
			return result === "OK"
		}
		// Fallback
		cleanupMemory()
		if (memoryFallback.has(key)) return false
		memoryFallback.set(key, { value })
		return true
	},

	/** Atomic set-if-not-exists with TTL — single command, no race window */
	async setnxex(key: string, value: string, ttlSeconds: number): Promise<boolean> {
		if (await isRedisAvailable()) {
			const result = await getRedis().set(key, value, "EX", ttlSeconds, "NX")
			return result === "OK"
		}
		// Fallback: single JS operation is atomic in single-threaded model
		cleanupMemory()
		if (memoryFallback.has(key)) return false
		memoryFallback.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 })
		return true
	},

	/** Check if key exists — returns 1 if exists, 0 if not */
	async exists(key: string): Promise<number> {
		if (await isRedisAvailable()) {
			return getRedis().exists(key)
		}
		cleanupMemory()
		return memoryFallback.has(key) ? 1 : 0
	},

	/** Get value for a key */
	async get(key: string): Promise<string | null> {
		if (await isRedisAvailable()) {
			return getRedis().get(key)
		}
		cleanupMemory()
		return memoryFallback.get(key)?.value ?? null
	},

	/** Delete a key */
	async del(key: string): Promise<number> {
		if (await isRedisAvailable()) {
			return getRedis().del(key)
		}
		return memoryFallback.delete(key) ? 1 : 0
	},
}
