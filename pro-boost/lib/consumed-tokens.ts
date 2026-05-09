/**
 * Persistent consumed-token tracking to prevent double-spending
 *
 * Uses Vercel KV (Redis) for distributed state.
 * Prevents the same JWT (identified by its jti claim) from being used
 * in concurrent requests across multiple serverless instances.
 */

import { persistentKv } from "./kv"
import { logDebug, logInfo, logWarn } from "./logger"

const CONSUMED_TTL = 86400 // 24 hours in seconds

/** Check if a token has already been consumed */
export async function isConsumed(jti: string): Promise<boolean> {
  logDebug("[consumed-tokens]", "Checking token", { jti })
  return (await persistentKv.exists(`consumed:${jti}`)) === 1
}

/**
 * Mark a token as consumed.
 * Returns false if the token was already consumed (race condition detected).
 */
export async function markConsumed(jti: string, newJti: string, newToken?: string): Promise<boolean> {
  const result = await persistentKv.setnxex(`consumed:${jti}`, newToken ?? newJti, CONSUMED_TTL)
  if (!result) {
    logWarn("[consumed-tokens]", "Race condition detected — token already consumed", { jti })
  } else {
    logInfo("[consumed-tokens]", "Token marked consumed", { jti })
  }
  return result
}

/** Get the stored value for an already-consumed token */
export async function getConsumedValue(jti: string): Promise<string | null> {
  const value = await persistentKv.get(`consumed:${jti}`)
  return value
}

/** Get the full replacement JWT for an already-consumed token (for race-condition recovery) */
export async function getReplacementToken(jti: string): Promise<string | null> {
  logDebug("[consumed-tokens]", "Fetching replacement token", { jti })
  return persistentKv.get(`consumed:${jti}`)
}

/** No-op cleanup — KV handles expiry automatically */
export function cleanup(): void {
  // KV TTL handles expiry automatically — no manual cleanup needed
}
