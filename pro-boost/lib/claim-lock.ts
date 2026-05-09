/**
 * Distributed mint-lock for preventing TOCTOU race conditions during credit confirmation
 *
 * Uses Vercel KV (Redis) for distributed locking across serverless instances.
 * Prevents concurrent requests from minting duplicate JWTs.
 */

import { persistentKv } from "./kv"
import { logDebug, logWarn } from "./logger"

const LOCK_TTL = 30 // 30 seconds

/**
 * Attempt to acquire a mint lock for a PaymentIntent.
 * Returns true if the lock was acquired, false if already locked.
 */
export async function acquireMintLock(paymentIntentId: string): Promise<boolean> {
  const acquired = await persistentKv.setnxex(`lock:${paymentIntentId}`, String(Date.now()), LOCK_TTL)
  if (!acquired) {
    logWarn("[claim-lock]", "Lock contention — already locked", { paymentIntentId })
  } else {
    logDebug("[claim-lock]", "Lock acquired", { paymentIntentId })
  }
  return acquired
}

/** Release the mint lock for a PaymentIntent */
export async function releaseMintLock(paymentIntentId: string): Promise<void> {
  logDebug("[claim-lock]", "Lock released", { paymentIntentId })
  await persistentKv.del(`lock:${paymentIntentId}`)
}

/** No-op — KV TTL handles stale lock cleanup automatically */
export function cleanupStaleLocks(): void {
  // KV TTL handles expiry automatically — no manual cleanup needed
}
