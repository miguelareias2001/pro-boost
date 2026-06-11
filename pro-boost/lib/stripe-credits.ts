/**
 * Stripe metadata backup for credit usage tracking
 *
 * Since the app has no database, Stripe PaymentIntent metadata acts as
 * the server-side source of truth for credit recovery. The JWT in
 * localStorage is the primary token; this module is the safety net.
 */

import type Stripe from "stripe"
import { PaymentError } from "./errors"
import { acquireMintLock, releaseMintLock } from "./claim-lock"
import { mintCreditToken } from "./credits"
import type { PackId } from "./pricing"
import { stripe } from "./stripe"
import { logError, logWarn, logInfo, logAudit } from "./logger"

export interface StripeCreditRecord {
	paymentIntentId: string
	email: string
	packId: string
	creditsTotal: number
	creditsUsed: number
	/** True if this record was recovered from a stuck "claiming:" state */
	recovered?: boolean
}

/** State retrieved from Stripe for cross-checking JWT replay */
export interface StripeTokenState {
	/** Credits used according to Stripe metadata, or null if unavailable */
	creditsUsed: number | null
	/** JTI of the last token that consumed a credit, or null if not tracked */
	lastConsumedJti: string | null
}

/**
 * Retry wrapper with exponential backoff.
 * @throws last error after all retries exhausted
 */
async function withRetry<T>(
	fn: () => Promise<T>,
	maxRetries: number = 3,
	baseDelayMs: number = 100,
): Promise<T> {
	let lastError: unknown
	for (let attempt = 0; attempt <= maxRetries; attempt++) {
		try {
			return await fn()
		} catch (error) {
			lastError = error
			if (attempt < maxRetries) {
				const delay = baseDelayMs * Math.pow(2, attempt)
				logWarn(
					"[stripe-credits]",
					`Retry ${attempt + 1}/${maxRetries} after ${delay}ms`,
					error instanceof Error ? error.message : error
				)
				await new Promise((resolve) => setTimeout(resolve, delay))
			}
		}
	}
	throw lastError
}

/**
 * Persist credit usage to Stripe PaymentIntent metadata.
 * Uses compare-and-swap (CAS) to prevent concurrent writes from lowering the counter.
 * Returns { ok: true } on success, { ok: false } if skipped or Stripe unavailable.
 * Throws PaymentError after retries exhausted so callers can alert/log.
 */
export async function backupCreditUsage(
	paymentIntentId: string,
	creditsUsed: number,
	packId: string,
	creditsTotal: number,
	email: string,
	consumedJti: string,
): Promise<{ ok: boolean; skipped?: boolean }> {
	if (!stripe) return { ok: false }

	try {
		await withRetry(async () => {
			// CAS: Read current state first
			const pi = await stripe!.paymentIntents.retrieve(paymentIntentId)
			const currentUsed = Number(pi.metadata?.credits_used ?? 0)

			// Only write if our value is strictly greater — prevents stale overwrites
			if (creditsUsed <= currentUsed) {
				logInfo(
					"[stripe-credits]",
					`CAS skip: current=${currentUsed}, proposed=${creditsUsed}`,
					{ paymentIntentId }
				)
				return { ok: true, skipped: true }
			}

			await stripe!.paymentIntents.update(paymentIntentId, {
				metadata: {
					...pi.metadata,
					type: "credit_pack",
					credits_total: String(creditsTotal),
					credits_used: String(creditsUsed),
					pack_id: packId,
					customer_email: email,
					last_consumed_jti: consumedJti,
				},
			})
			logAudit("[stripe]", "credit_backup", { purchaseId: paymentIntentId, creditsUsed, creditsTotal, packId, email })
		})
		return { ok: true }
	} catch (error) {
		logError(
			"[stripe-credits]",
			`Backup failed for PI ${paymentIntentId}`,
			error
		)
		throw new PaymentError(
			`Stripe backup failed after retries for ${paymentIntentId}: ${error instanceof Error ? error.message : String(error)}`
		)
	}
}

/**
 * Recover all credit records for a given email from Stripe.
 * Searches PaymentIntents with matching metadata and returns
 * them sorted newest-first.
 *
 * Handles both confirmed purchases (token_minted === "true") and
 * stuck claiming states (token_minted starts with "claiming:").
 * Stuck records are recovered inline via CAS mint-flow.
 */
export async function recoverCreditsByEmail(
	email: string
): Promise<StripeCreditRecord[]> {
	if (!stripe) return []

	try {
		const paymentIntents = await stripe.paymentIntents.list({
			limit: 100,
		})

		const finalized: StripeCreditRecord[] = []
		const stuck: Stripe.PaymentIntent[] = []

		for (const pi of paymentIntents.data) {
			const isCreditPack = pi.metadata.type === "credit_pack"
			const matchesEmail = pi.metadata.customer_email === email
			const isSucceeded = pi.status === "succeeded"

			if (!isCreditPack || !matchesEmail || !isSucceeded) continue

			if (pi.metadata.token_minted === "true") {
				finalized.push({
					paymentIntentId: pi.id,
					email,
					packId: pi.metadata.pack_id,
					creditsTotal: Number(pi.metadata.credits_total) || 0,
					creditsUsed: Number(pi.metadata.credits_used) || 0,
				})
			} else if (pi.metadata.token_minted?.startsWith("claiming:")) {
				stuck.push(pi)
			}
		}

		// Attempt inline CAS recovery for each stuck record
		const recovered = await recoverStuckRecords(stuck, email)

		// Merge and sort newest-first
		const allRecords = [...finalized, ...recovered]
		allRecords.sort((a, b) => b.paymentIntentId.localeCompare(a.paymentIntentId))

		return allRecords
	} catch (error) {
		logError(
			"[stripe-credits]",
			`Failed to recover credits for ${email}`,
			error
		)
		return []
	}
}

/**
 * Attempt CAS recovery on PaymentIntents stuck in "claiming:" state.
 * Logs errors but never throws — returns whatever was successfully recovered.
 */
async function recoverStuckRecords(
	stuckIntents: Stripe.PaymentIntent[],
	email: string
): Promise<StripeCreditRecord[]> {
	if (stuckIntents.length === 0) return []

	const recovered: StripeCreditRecord[] = []

	for (const pi of stuckIntents) {
		try {
			const record = await attemptClaimingRecovery(pi, email)
			if (record) recovered.push(record)
		} catch (error) {
			logError(
				"[stripe-credits]",
				`Recovery failed for stuck PI ${pi.id}`,
				error
			)
		}
	}

	return recovered
}

/**
 * Execute the full CAS mint-flow for a single stuck PaymentIntent.
 * Returns the recovered record, or null if the claim was lost.
 */
async function attemptClaimingRecovery(
	pi: Stripe.PaymentIntent,
	email: string
): Promise<StripeCreditRecord | null> {
	if (!stripe) return null

	// Step 1: Acquire the mint lock
	const locked = await acquireMintLock(pi.id)
	if (!locked) {
		logWarn(
			"[stripe-credits]",
			`Cannot acquire lock for stuck PI ${pi.id} — another process may be handling it`
		)
		return null
	}

	try {
		// Step 2: Atomic CAS claim
		const claim = await atomicStripeClaim(pi.id)

		if (!claim.won) {
			if (claim.paymentIntent?.metadata.token_minted === "true") {
				return {
					paymentIntentId: claim.paymentIntent.id,
					email,
					packId: claim.paymentIntent.metadata.pack_id,
					creditsTotal: Number(claim.paymentIntent.metadata.credits_total) || 0,
					creditsUsed: Number(claim.paymentIntent.metadata.credits_used) || 0,
				}
			}
			logWarn(
				"[stripe-credits]",
				`Lost CAS race for stuck PI ${pi.id} — another process claimed it`
			)
			return null
		}

		// Step 3: We won — extract metadata and mint the token
		const claimed = claim.paymentIntent!
		const packId = claimed.metadata.pack_id as PackId
		const creditsTotal = Number(claimed.metadata.credits_total) || 0
		const customerEmail = claimed.metadata.customer_email

		if (!packId || !customerEmail || !creditsTotal) {
			logError(
				"[stripe-credits]",
				`Incomplete metadata on stuck PI ${pi.id} — cannot recover`
			)
			return null
		}

		const creditToken = await mintCreditToken({
			purchaseId: claimed.id,
			email: customerEmail,
			packId,
			creditsTotal,
			creditsUsed: 0,
		})

		// Step 5: Finalize — mark as minted with the new token
		await stripe.paymentIntents.update(pi.id, {
			metadata: { ...claimed.metadata, token_minted: "true", credit_token: creditToken },
		})

		logAudit("[stripe]", "credit_recovered", {
			email: customerEmail,
			creditsRecovered: creditsTotal,
			purchaseId: claimed.id,
			packId,
		})

		return {
			paymentIntentId: claimed.id,
			email: customerEmail,
			packId,
			creditsTotal,
			creditsUsed: 0,
			recovered: true,
		}
	} finally {
		await releaseMintLock(pi.id)
	}
}

/**
 * Retrieve the authoritative credits_used count from Stripe PaymentIntent metadata.
 * Returns null if Stripe is unavailable, PI not found, or metadata is missing.
 * This is the cross-check source to detect JWT replay attacks when KV state is lost.
 */
export async function getStripeCreditsUsed(
	paymentIntentId: string
): Promise<number | null> {
	if (!stripe) return null

	try {
		const pi = await stripe.paymentIntents.retrieve(paymentIntentId)
		const raw = pi.metadata?.credits_used
		if (raw === undefined || raw === null) return null
		const parsed = Number(raw)
		return Number.isNaN(parsed) ? null : parsed
	} catch (error) {
		logError(
			"[stripe-credits]",
			`Failed credits_used for ${paymentIntentId}`,
			error
		)
		return null
	}
}

/**
 * Retrieve the authoritative token state from Stripe PaymentIntent metadata.
 * Returns credits_used and last_consumed_jti for cross-checking JWT replay attacks.
 * Returns null values if Stripe is unavailable, PI not found, or metadata is missing.
 */
export async function getStripeTokenState(
	paymentIntentId: string
): Promise<StripeTokenState> {
	if (!stripe) return { creditsUsed: null, lastConsumedJti: null }

	try {
		const pi = await stripe.paymentIntents.retrieve(paymentIntentId)
		const rawUsed = pi.metadata?.credits_used
		const parsedUsed = rawUsed !== undefined && rawUsed !== null
			? Number(rawUsed)
			: null

		return {
			creditsUsed: parsedUsed !== null && !Number.isNaN(parsedUsed) ? parsedUsed : null,
			lastConsumedJti: pi.metadata?.last_consumed_jti ?? null,
		}
	} catch (error) {
		logError(
			"[stripe-credits]",
			`Failed token state for ${paymentIntentId}`,
			error
		)
		return { creditsUsed: null, lastConsumedJti: null }
	}
}

/** Sum up remaining credits across all Stripe credit records */
export function calculateTotalRemaining(
	records: StripeCreditRecord[]
): number {
	return records.reduce(
		(sum, record) => sum + (record.creditsTotal - record.creditsUsed),
		0
	)
}

/**
 * Atomic compare-and-swap claim on a PaymentIntent.
 * Writes a unique claimId to token_minted, then re-reads to verify we won the race.
 * Returns { won: true, paymentIntent } if our claim succeeded,
 * or { won: false } if another process claimed it or finalized it first.
 */
export async function atomicStripeClaim(
	paymentIntentId: string
): Promise<{ won: boolean; paymentIntent?: Stripe.PaymentIntent }> {
	if (!stripe) return { won: false }

	const claimId = crypto.randomUUID()
	// Read current metadata before CAS write to preserve all fields
	const current = await stripe.paymentIntents.retrieve(paymentIntentId)
	await stripe.paymentIntents.update(paymentIntentId, {
		metadata: { ...current.metadata, token_minted: `claiming:${claimId}` },
	})

	const claimed = await stripe.paymentIntents.retrieve(paymentIntentId)

	// Another process already finalized it
	if (claimed.metadata.token_minted === "true") {
		return { won: false, paymentIntent: claimed }
	}

	// Another claimId won — we lost the race
	if (claimed.metadata.token_minted !== `claiming:${claimId}`) {
		return { won: false }
	}

	return { won: true, paymentIntent: claimed }
}
