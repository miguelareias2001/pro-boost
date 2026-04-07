/**
 * JWT-based credit token system for Pro Boost
 *
 * Credits are stored in signed JWTs held by the client (localStorage).
 * Each token represents a single purchase and tracks usage.
 * Stripe metadata serves as a server-side backup for recovery.
 *
 * Race condition protection: consumed-token tracking prevents the same JWT
 * from being used in concurrent requests (double-spending).
 *
 * Dual-failure edge case: if BOTH Vercel KV and Stripe are simultaneously
 * unavailable, replay detection is weakened — KV falls back to a per-process
 * in-memory map (lost on cold starts) and the Stripe cross-check returns null
 * (fail-open). This is an acceptable tradeoff given the improbability of a
 * simultaneous outage of two independent providers.
 */

import { SignJWT, jwtVerify } from "jose"
import type { PackId } from "./pricing"
import { isConsumed, markConsumed, getConsumedValue, getReplacementToken, cleanup } from "./consumed-tokens"
import { getStripeTokenState } from "./stripe-credits"
import { AppError, AuthError, ConfigurationError } from "./errors"

export interface CreditPayload {
	/** Stripe PaymentIntent ID — unique per purchase */
	purchaseId: string
	/** Buyer email address */
	email: string
	/** Which credit pack was purchased */
	packId: PackId
	/** Total credits in this pack */
	creditsTotal: number
	/** Credits consumed so far */
	creditsUsed: number
}

/** Internal JWT payload including the JTI for race condition tracking */
interface CreditPayloadWithJti extends CreditPayload {
	jti: string
}

/** Credits are valid for 1 year from purchase */
const JWT_EXPIRY = "365d"

function getSecret(): Uint8Array {
	const secret = process.env.JWT_SECRET
	if (!secret) {
		throw new ConfigurationError("JWT_SECRET environment variable is not set")
	}
	return new TextEncoder().encode(secret)
}

/** Mint a new credit token after a successful purchase */
export async function mintCreditToken(
	payload: CreditPayload
): Promise<string> {
	return new SignJWT({
		email: payload.email,
		packId: payload.packId,
		creditsTotal: payload.creditsTotal,
		creditsUsed: payload.creditsUsed,
	})
		.setSubject(payload.purchaseId)
		.setProtectedHeader({ alg: "HS256" })
		.setIssuedAt()
		.setExpirationTime(JWT_EXPIRY)
		.setJti(crypto.randomUUID())
		.sign(getSecret())
}

/** Verify and decode a credit token, throwing on invalid/expired tokens */
export async function verifyCreditToken(
	token: string
): Promise<CreditPayloadWithJti> {
	const { payload } = await jwtVerify(token, getSecret())

	const purchaseId = payload.sub
	if (!purchaseId) {
		throw new AuthError("Credit token missing purchase ID (subject)")
	}

	const jti = payload.jti
	if (!jti) {
		throw new AuthError("Credit token missing token ID (jti)")
	}

	return {
		purchaseId,
		email: payload.email as string,
		packId: payload.packId as PackId,
		creditsTotal: payload.creditsTotal as number,
		creditsUsed: payload.creditsUsed as number,
		jti,
	}
}

/**
 * Consume one credit from the token.
 * Returns a fresh token with creditsUsed incremented.
 * Throws a descriptive error if no credits remain.
 * Protected against race conditions via consumed-token tracking.
 */
export async function useCredit(
	token: string
): Promise<{ newToken: string; creditsRemaining: number; resolvedCreditsUsed: number }> {
	// Trigger periodic cleanup of old consumed entries
	cleanup()

	const payload = await verifyCreditToken(token)

	// Guard: check if this specific token has already been consumed (race condition)
	if (await isConsumed(payload.jti)) {
		const replacementJti = await getConsumedValue(payload.jti)
		throw new AppError(
			`This credit has already been consumed.${replacementJti ? ` Replacement token ID: ${replacementJti}` : ""} Please use the latest token.`,
			"This credit has already been consumed. Please use the latest token.",
		)
	}

	// Stripe cross-check: detect JWT replay when KV state was lost (cold start / outage)
	// Stripe is the authoritative server-side counter; JWT is the fast client-side cache.
	let resolvedCreditsUsed = payload.creditsUsed
	const stripeState = await getStripeTokenState(payload.purchaseId)

	// Exact JTI replay: this specific token was already consumed and backed up to Stripe
	if (stripeState.lastConsumedJti === payload.jti) {
		console.warn(
			`[credits] Exact JTI replay detected: token jti=${payload.jti} was already consumed for PI ${payload.purchaseId}`
		)
		const replacement = await getReplacementToken(payload.jti)
		throw new AppError(
			`This credit has already been consumed (Stripe confirmed).${replacement ? ` Replacement token ID: ${await getConsumedValue(payload.jti)}` : ""} Please use the latest token.`,
			"This credit has already been consumed. Please use the latest token.",
		)
	}

	// Credits replay: Stripe knows more credits were used than the JWT claims
	if (stripeState.creditsUsed !== null && stripeState.creditsUsed > payload.creditsUsed) {
		console.warn(
			`[credits] Replay detected: Stripe credits_used (${stripeState.creditsUsed}) > JWT credits_used (${payload.creditsUsed}) for PI ${payload.purchaseId}`
		)
		resolvedCreditsUsed = stripeState.creditsUsed
	}

	if (resolvedCreditsUsed >= payload.creditsTotal) {
		throw new AppError(
			`All credits already consumed for pack "${payload.packId}" (${payload.creditsTotal} total). Stripe confirmed ${resolvedCreditsUsed} used.`,
			"All credits already consumed for this purchase. Please purchase a new credit pack.",
		)
	}

	const updatedPayload: CreditPayload = {
		purchaseId: payload.purchaseId,
		email: payload.email,
		packId: payload.packId,
		creditsTotal: payload.creditsTotal,
		creditsUsed: resolvedCreditsUsed + 1,
	}

	const newToken = await mintCreditToken(updatedPayload)

	// Extract the new JTI to mark consumption
	const newPayload = await verifyCreditToken(newToken)

	// Guard: mark as consumed — if already consumed by a concurrent request, this fails
	const marked = await markConsumed(payload.jti, newPayload.jti, newToken)
	if (!marked) {
		throw new AppError(
			"Credit was consumed by another request. Please use the latest token.",
			"Credit was consumed by another request. Please use the latest token.",
		)
	}

	return {
		newToken,
		creditsRemaining: updatedPayload.creditsTotal - updatedPayload.creditsUsed,
		resolvedCreditsUsed,
	}
}

/**
 * Attempt to resolve the correct token after a useCredit race-condition failure.
 * When two concurrent requests use the same token, the losing request can call
 * this to retrieve the winning request's replacement JWT from the consumed-tokens map.
 * Returns null if no replacement is found.
 */
export async function getReplacementCreditToken(
	oldToken: string
): Promise<string | null> {
	try {
		const payload = await verifyCreditToken(oldToken)
		return await getReplacementToken(payload.jti)
	} catch {
		return null
	}
}

/**
 * Read the credit balance without consuming a credit.
 * Cross-checks Stripe metadata to return the authoritative balance.
 * Falls back to JWT-only if Stripe is unavailable.
 */
export async function getCreditBalance(
	token: string
): Promise<{ total: number; used: number; remaining: number }> {
	const payload = await verifyCreditToken(token)

	let creditsUsed = payload.creditsUsed
	const creditsTotal = payload.creditsTotal

	// Cross-check with Stripe (authoritative source of truth)
	const stripeCreditsUsed = await getStripeTokenState(payload.purchaseId)
	if (stripeCreditsUsed.creditsUsed !== null && stripeCreditsUsed.creditsUsed > creditsUsed) {
		console.warn(
			`[credits] getCreditBalance: Stripe credits_used (${stripeCreditsUsed.creditsUsed}) > JWT credits_used (${creditsUsed}) for PI ${payload.purchaseId}. Using Stripe count.`
		)
		creditsUsed = stripeCreditsUsed.creditsUsed
	}

	return {
		total: creditsTotal,
		used: creditsUsed,
		remaining: creditsTotal - creditsUsed,
	}
}
