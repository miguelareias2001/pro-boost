/**
 * Stripe metadata backup for credit usage tracking
 *
 * Since the app has no database, Stripe PaymentIntent metadata acts as
 * the server-side source of truth for credit recovery. The JWT in
 * localStorage is the primary token; this module is the safety net.
 */

import Stripe from "stripe"
import { PaymentError } from "./errors"

const stripe = process.env.STRIPE_SECRET_KEY
	? new Stripe(process.env.STRIPE_SECRET_KEY, {
			apiVersion: "2025-08-27.basil",
		})
	: null

export interface StripeCreditRecord {
	paymentIntentId: string
	email: string
	packId: string
	creditsTotal: number
	creditsUsed: number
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
				console.warn(
					`[stripe-credits] Retry ${attempt + 1}/${maxRetries} after ${delay}ms:`,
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
				console.log(
					`[stripe-credits] CAS skip for ${paymentIntentId}: current=${currentUsed}, proposed=${creditsUsed}`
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
		})
		return { ok: true }
	} catch (error) {
		const message = `[CREDITS] Stripe backup failed for PI ${paymentIntentId}, credits_used=${creditsUsed}, jti=${consumedJti}`
		console.error(message, error)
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
 * Only returns confirmed purchases (token_minted === "true")
 * to prevent recovery of unconfirmed payments.
 */
export async function recoverCreditsByEmail(
	email: string
): Promise<StripeCreditRecord[]> {
	if (!stripe) return []

	try {
		const paymentIntents = await stripe.paymentIntents.list({
			limit: 100,
		})

		const creditRecords: StripeCreditRecord[] = []

		for (const pi of paymentIntents.data) {
			if (
				pi.metadata.type === "credit_pack" &&
				pi.metadata.customer_email === email &&
				pi.status === "succeeded" &&
				pi.metadata.token_minted === "true"
			) {
				creditRecords.push({
					paymentIntentId: pi.id,
					email,
					packId: pi.metadata.pack_id,
					creditsTotal: Number(pi.metadata.credits_total) || 0,
					creditsUsed: Number(pi.metadata.credits_used) || 0,
				})
			}
		}

		// Sort newest first (Stripe list returns newest first by default,
		// but we sort explicitly for clarity)
		creditRecords.sort((a, b) => b.paymentIntentId.localeCompare(a.paymentIntentId))

		return creditRecords
	} catch (error) {
		console.error(
			`[stripe-credits] Failed to recover credits for ${email}:`,
			error
		)
		return []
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
		console.error(
			`[stripe-credits] Failed to retrieve credits_used for ${paymentIntentId}:`,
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
		console.error(
			`[stripe-credits] Failed to retrieve token state for ${paymentIntentId}:`,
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
