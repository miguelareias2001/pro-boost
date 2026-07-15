/**
 * One-time-password gate for email-only credit recovery.
 *
 * Email alone is not authentication (it can be known/guessed by an attacker),
 * so the email-only recovery path requires a 6-digit code mailed to that
 * address. Codes are single-use, TTL-bound, and brute-force-limited.
 */
import { randomInt } from "crypto"
import { persistentKv } from "./kv"
import { safeCompare } from "./request-utils"
import { logInfo, logWarn } from "./logger"

const OTP_TTL_SEC = 600 // 10 minutes
const OTP_MAX_ATTEMPTS = 5

const codeKey = (email: string) => `recover:otp-code:${email}`
const attemptsKey = (email: string) => `recover:otp-attempts:${email}`

function generateOtp(): string {
  // crypto.randomInt is uniform over [0, 1_000_000) — no modulo bias.
  return String(randomInt(0, 1_000_000)).padStart(6, "0")
}

/** Issue (or re-issue) a recovery OTP. Overwrites any prior code and resets attempts. */
export async function issueRecoveryOtp(email: string): Promise<string> {
  const code = generateOtp()
  await Promise.all([
    persistentKv.setex(codeKey(email), code, OTP_TTL_SEC),
    persistentKv.del(attemptsKey(email)),
  ])
  logInfo("[recovery-otp]", "OTP issued", { email })
  return code
}

/**
 * Verify and consume the OTP. Single-use: the code is deleted on success.
 * Voids the code after OTP_MAX_ATTEMPTS wrong submissions to bound brute force.
 */
export async function consumeRecoveryOtp(email: string, submitted: string): Promise<boolean> {
  if (!/^\d{6}$/.test(submitted)) return false

  const stored = await persistentKv.get(codeKey(email))
  if (!stored) return false

  const attempts = await persistentKv.increx(attemptsKey(email), OTP_TTL_SEC)
  if (attempts > OTP_MAX_ATTEMPTS) {
    await persistentKv.del(codeKey(email))
    logWarn("[recovery-otp]", "OTP attempts exhausted — code voided", { email })
    return false
  }

  if (!safeCompare(submitted, stored)) return false

  // Single-use, race-safe: DEL returns the number of keys removed, so under two
  // concurrent submissions of the same valid code only the one that actually
  // removes the key (returns 1) wins. Also fails closed if Redis drops between
  // the read and the burn (in-memory DEL returns 0) — the caller retries rather
  // than the code being replayable.
  const burned = await persistentKv.del(codeKey(email))
  if (burned !== 1) return false
  await persistentKv.del(attemptsKey(email))
  return true
}
