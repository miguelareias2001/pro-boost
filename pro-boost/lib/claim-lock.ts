/**
 * Mint-lock for preventing TOCTOU race conditions during credit confirmation
 *
 * In-memory Map with TTL cleanup — works for single-instance deployments.
 * Prevents concurrent requests from minting duplicate JWTs during the gap
 * between checking Stripe metadata and updating it.
 */

interface LockEntry {
	timestamp: number
}

const locks = new Map<string, LockEntry>()
const LOCK_TTL = 30_000 // 30 seconds max hold
const CLEANUP_INTERVAL = 60_000 // cleanup every minute

let lastCleanup = Date.now()

/**
 * Attempt to acquire a mint lock for a PaymentIntent.
 * Returns true if the lock was acquired, false if already locked.
 */
export function acquireMintLock(paymentIntentId: string): boolean {
	cleanupStaleLocks()

	if (locks.has(paymentIntentId)) return false
	locks.set(paymentIntentId, { timestamp: Date.now() })
	return true
}

/** Release the mint lock for a PaymentIntent */
export function releaseMintLock(paymentIntentId: string): void {
	locks.delete(paymentIntentId)
}

/** Remove expired locks to prevent memory leaks */
export function cleanupStaleLocks(): void {
	const now = Date.now()
	if (now - lastCleanup < CLEANUP_INTERVAL) return
	lastCleanup = now
	for (const [key, entry] of locks) {
		if (now - entry.timestamp > LOCK_TTL) locks.delete(key)
	}
}
