/**
 * JWT-based credit token system for Pro Boost
 *
 * Credits are stored in signed JWTs held in HttpOnly cookies (__Host-credit-token).
 * Each token represents a single purchase and tracks usage.
 * Stripe metadata serves as a server-side backup for recovery.
 *
 * Race condition protection: consumed-token tracking prevents the same JWT
 * from being used in concurrent requests (double-spending).
 *
 * Dual-failure edge case: if BOTH Railway Redis and Stripe are simultaneously
 * unavailable, replay detection is weakened — KV falls back to a per-process
 * in-memory map (lost on cold starts) and the Stripe cross-check returns null
 * (fail-open). This is an acceptable tradeoff given the improbability of a
 * simultaneous outage of two independent providers.
 */

import { SignJWT, jwtVerify } from "jose"
import { z } from "zod"
import { CREDIT_PACKS, type PackId } from "./pricing"
import { isConsumed, markConsumed, getConsumedValue, getReplacementToken } from "./consumed-tokens"
import { getStripeTokenState } from "./stripe-credits"
import { AppError, AuthError, ConfigurationError } from "./errors"
import { logWarn, logError, logInfo, logAudit } from "./logger"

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

/** Pack IDs derived from CREDIT_PACKS for Zod enum validation */
const PACK_IDS = Object.keys(CREDIT_PACKS) as [PackId, ...PackId[]]

/**
 * Validates the runtime shape of JWT payload claims before casting.
 * Prevents tampered or malformed tokens from silently passing invalid data.
 */
export const CreditTokenPayloadSchema = z
	.object({
		email: z.string().min(1, "Email is required"),
		packId: z.enum(PACK_IDS),
		creditsTotal: z.number().int().positive("Credits total must be a positive integer"),
		creditsUsed: z.number().int().nonnegative("Credits used must be a non-negative integer"),
	})
	.refine((data) => data.creditsUsed <= data.creditsTotal, {
		message: "Credits used cannot exceed total credits",
	})

/** Credits are valid for 90 days from purchase */
const JWT_EXPIRY = "90d"

function getSecret(): Uint8Array {
	const secret = process.env.JWT_SECRET
	if (!secret) {
		throw new ConfigurationError("JWT_SECRET environment variable is not set")
	}
	if (secret.length < 32) {
		throw new ConfigurationError(
			`JWT_SECRET must be at least 32 characters (got ${secret.length}). Generate with: openssl rand -hex 32`
		)
	}
	if (secret.length < 64) {
		logWarn("[credits]", `JWT_SECRET is ${secret.length} chars — recommended minimum is 64 chars`)
	}
	return new TextEncoder().encode(secret)
}

/** Mint a new credit token after a successful purchase */
export async function mintCreditToken(
	payload: CreditPayload
): Promise<string> {
	const token = await new SignJWT({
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

	logAudit("[credits]", "credit_minted", { purchaseId: payload.purchaseId, email: payload.email, packId: payload.packId, creditsTotal: payload.creditsTotal })

	return token
}

/** Verify and decode a credit token, throwing on invalid/expired tokens */
export async function verifyCreditToken(
	token: string
): Promise<CreditPayloadWithJti> {
	// Pin HS256 — defends against algorithm-confusion (e.g. alg:"none" or asymmetric
	// misuse). All credit tokens are minted with HS256, so legit tokens still pass.
	const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] })

	const purchaseId = payload.sub
	if (!purchaseId) {
		throw new AuthError("Credit token missing purchase ID (subject)")
	}

	const jti = payload.jti
	if (!jti) {
		throw new AuthError("Credit token missing token ID (jti)")
	}

	const result = CreditTokenPayloadSchema.safeParse({
		email: payload.email,
		packId: payload.packId,
		creditsTotal: payload.creditsTotal,
		creditsUsed: payload.creditsUsed,
	})

	if (!result.success) {
		const messages = result.error.issues.map((i) => i.message).join(", ")
		throw new AuthError(`Credit token payload validation failed: ${messages}`)
	}

	return {
		purchaseId,
		jti,
		...result.data,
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
	const payload = await verifyCreditToken(token)

	// Guard: check if this specific token has already been consumed (race condition)
	if (await isConsumed(payload.jti)) {
		const replacementJti = await getConsumedValue(payload.jti)
		throw new AppError(
			`Credit already consumed. JTI: ${payload.jti}`,
			"This credit has already been consumed. Please use the latest token.",
		)
	}

	// Stripe cross-check: detect JWT replay when KV state was lost (cold start / outage)
	// Stripe is the authoritative server-side counter; JWT is the fast client-side cache.
	let resolvedCreditsUsed = payload.creditsUsed
	const stripeState = await getStripeTokenState(payload.purchaseId)

	// Exact JTI replay: this specific token was already consumed and backed up to Stripe
	if (stripeState.lastConsumedJti === payload.jti) {
		logWarn("[credits]", "Exact JTI replay detected", { jti: payload.jti, purchaseId: payload.purchaseId })
		const replacement = await getReplacementToken(payload.jti)
		throw new AppError(
			`Credit already consumed (Stripe confirmed). JTI: ${payload.jti}`,
			"This credit has already been consumed. Please use the latest token.",
		)
	}

	// Credits replay: Stripe knows more credits were used than the JWT claims
	if (stripeState.creditsUsed !== null && stripeState.creditsUsed > payload.creditsUsed) {
		logWarn("[credits]", "Credits replay detected: Stripe count exceeds JWT", { stripeCreditsUsed: stripeState.creditsUsed, jwtCreditsUsed: payload.creditsUsed, purchaseId: payload.purchaseId })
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

	logAudit("[credits]", "credit_consumed", { purchaseId: payload.purchaseId, creditsRemaining: updatedPayload.creditsTotal - updatedPayload.creditsUsed })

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
 * Refresh a stale JWT by cross-checking Stripe metadata.
 * If Stripe reports more credits used than the JWT claims, mints a corrected token.
 * Returns null if the JWT is already up-to-date or Stripe is unavailable.
 */
export async function refreshCreditToken(token: string): Promise<string | null> {
	const payload = await verifyCreditToken(token)
	const stripeState = await getStripeTokenState(payload.purchaseId)
	const stripeUsed = stripeState.creditsUsed
	if (stripeUsed !== null && stripeUsed > payload.creditsUsed) {
		// Guard: reject corrupted Stripe data (creditsUsed > creditsTotal)
		if (stripeUsed > payload.creditsTotal) {
			logWarn("[credits]", "Stripe reports more credits used than purchased — possible metadata corruption", {
				stripeUsed,
				creditsTotal: payload.creditsTotal,
				purchaseId: payload.purchaseId,
			})
			return null
		}
		logInfo("[credits]", "Refreshing stale JWT against Stripe state", {
			jwtCreditsUsed: payload.creditsUsed,
			stripeCreditsUsed: stripeUsed,
			purchaseId: payload.purchaseId,
		})
		return mintCreditToken({
			purchaseId: payload.purchaseId,
			email: payload.email,
			packId: payload.packId,
			creditsTotal: payload.creditsTotal,
			creditsUsed: stripeUsed,
		})
	}
	return null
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
		logWarn("[credits]", "JWT balance differs from Stripe", { jwtCreditsUsed: creditsUsed, stripeCreditsUsed: stripeCreditsUsed.creditsUsed, purchaseId: payload.purchaseId })
		creditsUsed = stripeCreditsUsed.creditsUsed
	}

	return {
		total: creditsTotal,
		used: creditsUsed,
		remaining: creditsTotal - creditsUsed,
	}
}
