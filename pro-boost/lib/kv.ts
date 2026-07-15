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
	/**
	 * Atomic increment with expiry — single round-trip, no race window.
	 * Uses Redis MULTI/EXEC for atomicity. In-memory fallback is naturally
	 * atomic in single-threaded JS.
	 */
		async increx(key: string, seconds: number): Promise<number> {
			if (await isRedisAvailable()) {
				try {
					// Lua script: INCR + only set TTL on first increment (n == 1)
					const result = await getRedis().eval(
						`local n = redis.call('INCR', KEYS[1])
						 if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
						 return n`,
						1, key, String(seconds)
					)
					return result as number
				} catch (err) {
					logWarn("[kv]", "Redis increx failed — falling back to in-memory", { key, error: err instanceof Error ? err.message : String(err) })
					redisAvailable = false
					lastCheck = Date.now()
				}
			}
		// In-memory: atomic in single-threaded model
		cleanupMemory()
		const existing = memoryFallback.get(key)
		const current = Number(existing?.value ?? "0")
		const next = current + 1
		memoryFallback.set(key, {
			value: String(next),
			expiresAt: existing ? existing.expiresAt : Date.now() + seconds * 1000,
		})
		return next
	},

	/** Set expiry on a key (seconds) */
	async expire(key: string, seconds: number): Promise<boolean> {
		if (await isRedisAvailable()) {
			try {
				const result = await getRedis().expire(key, seconds)
				return result === 1
			} catch (err) {
				logWarn("[kv]", "Redis expire failed — falling back to in-memory", { key, error: err instanceof Error ? err.message : String(err) })
				redisAvailable = false
				lastCheck = Date.now()
			}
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
			try {
				const result = await getRedis().set(key, value, "NX")
				return result === "OK"
			} catch (err) {
				logWarn("[kv]", "Redis setnx failed — falling back to in-memory", { key, error: err instanceof Error ? err.message : String(err) })
				redisAvailable = false
				lastCheck = Date.now()
			}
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
			try {
				const result = await getRedis().set(key, value, "EX", ttlSeconds, "NX")
				return result === "OK"
			} catch (err) {
				logWarn("[kv]", "Redis setnxex failed — falling back to in-memory", { key, error: err instanceof Error ? err.message : String(err) })
				redisAvailable = false
				lastCheck = Date.now()
			}
		}
		// Fallback: single JS operation is atomic in single-threaded model
		cleanupMemory()
		if (memoryFallback.has(key)) return false
		memoryFallback.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 })
		return true
	},

	/** Set with TTL, overwriting any existing value. For short-lived codes (recovery OTPs). */
	async setex(key: string, value: string, ttlSeconds: number): Promise<boolean> {
		if (await isRedisAvailable()) {
			try {
				const result = await getRedis().set(key, value, "EX", ttlSeconds)
				return result === "OK"
			} catch (err) {
				logWarn("[kv]", "Redis setex failed — falling back to in-memory", { key, error: err instanceof Error ? err.message : String(err) })
				redisAvailable = false
				lastCheck = Date.now()
			}
		}
		cleanupMemory()
		memoryFallback.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 })
		return true
	},

	/** Check if key exists — returns 1 if exists, 0 if not */
	async exists(key: string): Promise<number> {
		if (await isRedisAvailable()) {
			try {
				return await getRedis().exists(key)
			} catch (err) {
				logWarn("[kv]", "Redis exists failed — falling back to in-memory", { key, error: err instanceof Error ? err.message : String(err) })
				redisAvailable = false
				lastCheck = Date.now()
			}
		}
		cleanupMemory()
		return memoryFallback.has(key) ? 1 : 0
	},

	/** Get value for a key */
	async get(key: string): Promise<string | null> {
		if (await isRedisAvailable()) {
			try {
				return await getRedis().get(key)
			} catch (err) {
				logWarn("[kv]", "Redis get failed — falling back to in-memory", { key, error: err instanceof Error ? err.message : String(err) })
				redisAvailable = false
				lastCheck = Date.now()
			}
		}
		cleanupMemory()
		return memoryFallback.get(key)?.value ?? null
	},

	/** Delete a key */
	async del(key: string): Promise<number> {
		if (await isRedisAvailable()) {
			try {
				return await getRedis().del(key)
			} catch (err) {
				logWarn("[kv]", "Redis del failed — falling back to in-memory", { key, error: err instanceof Error ? err.message : String(err) })
				redisAvailable = false
				lastCheck = Date.now()
			}
		}
		return memoryFallback.delete(key) ? 1 : 0
	},
}

/** Check if KV is running in degraded (in-memory fallback) mode.
 *  Returns true when Redis hasn't been confirmed available (null = unknown = degraded). */
export function isKvDegraded(): boolean {
	return redisAvailable !== true
}
