/**
 * Stripe metadata backup for credit usage tracking
 *
 * Since the app has no database, Stripe PaymentIntent metadata acts as
 * the server-side source of truth for credit recovery. The JWT in
 * localStorage is the primary token; this module is the safety net.
 */

import Stripe from "stripe"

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

/**
 * Persist credit usage to Stripe PaymentIntent metadata.
 * Fire-and-forget — errors are logged but never thrown,
 * since the JWT token is the authoritative source.
 */
export async function backupCreditUsage(
	paymentIntentId: string,
	creditsUsed: number,
	packId: string,
	creditsTotal: number,
	email: string
): Promise<void> {
	if (!stripe) return

	try {
		await stripe.paymentIntents.update(paymentIntentId, {
			metadata: {
				type: "credit_pack",
				credits_total: String(creditsTotal),
				credits_used: String(creditsUsed),
				pack_id: packId,
				customer_email: email,
			},
		})
	} catch (error) {
		console.error(
			`[stripe-credits] Failed to backup credit usage for ${paymentIntentId}:`,
			error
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

/** Sum up remaining credits across all Stripe credit records */
export function calculateTotalRemaining(
	records: StripeCreditRecord[]
): number {
	return records.reduce(
		(sum, record) => sum + (record.creditsTotal - record.creditsUsed),
		0
	)
}
