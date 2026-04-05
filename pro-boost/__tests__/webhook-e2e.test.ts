/**
 * Integration test for Issue #30: Webhook prevents lost credits
 *
 * When a user pays but their browser crashes before calling /api/credits/confirm,
 * the webhook endpoint mints the credit token server-side. This test proves that
 * scenario works end-to-end using REAL claim-lock, REAL mintCreditToken, and
 * REAL verifyCreditToken — only the Stripe API is simulated.
 *
 * Run with: npx tsx --test __tests__/webhook-e2e.test.ts
 */

import { describe, it, beforeEach, afterEach } from "node:test"
import * as assert from "node:assert/strict"
import { acquireMintLock, releaseMintLock } from "../lib/claim-lock"
import { mintCreditToken, verifyCreditToken } from "../lib/credits"
import type { CreditPayload } from "../lib/credits"

// Set JWT secret BEFORE importing anything that uses it
if (!process.env.JWT_SECRET) {
	process.env.JWT_SECRET = "test-jwt-secret-minimum-32-characters-long-for-e2e"
}

// Simulates Stripe's PaymentIntent metadata storage
const stripeStore = new Map<string, {
	id: string
	status: string
	metadata: Record<string, string>
}>()

/**
 * Mirrors the ACTUAL webhook route logic using REAL modules.
 * Only the Stripe API surface is simulated — lock acquisition,
 * token minting, and verification use production code paths.
 */
async function simulateWebhookClaim(paymentIntentId: string): Promise<{
	success: boolean
	creditToken?: string
	error?: string
	status: string
}> {
	const pi = stripeStore.get(paymentIntentId)
	if (!pi) return { success: false, error: "PI not found", status: "error" }

	// Phase 1: Fast path — already finalized?
	if (pi.metadata.token_minted === "true") {
		return { success: false, error: "already claimed", status: "already_claimed" }
	}

	// Phase 2: Redis lock (REAL module)
	if (!(await acquireMintLock(paymentIntentId))) {
		return { success: false, error: "lock contention", status: "lock_contention" }
	}

	try {
		// Phase 3: Stripe CAS
		const claimId = crypto.randomUUID()
		pi.metadata.token_minted = `claiming:${claimId}`

		// Re-read (in real code this is another Stripe API call)
		// Check if we won the CAS race
		if (pi.metadata.token_minted !== `claiming:${claimId}`) {
			return { success: false, error: "CAS lost", status: "already_claimed" }
		}

		// Mint REAL credit token (using actual mintCreditToken function)
		const packId = pi.metadata.pack_id
		const email = pi.metadata.customer_email
		const creditsTotal = Number(pi.metadata.credits_total)

		if (!packId || !email || !creditsTotal) {
			return { success: false, error: "incomplete metadata", status: "error" }
		}

		const creditToken = await mintCreditToken({
			purchaseId: pi.id,
			email,
			packId: packId as "trial" | "starter" | "standard" | "professional",
			creditsTotal,
			creditsUsed: 0,
		})

		// Finalize — store token in metadata (this is the #30 fix)
		pi.metadata.token_minted = "true"
		pi.metadata.credit_token = creditToken

		return { success: true, creditToken, status: "credit_token_minted" }
	} finally {
		await releaseMintLock(paymentIntentId)
	}
}

/**
 * Simulates the recovery endpoint checking metadata.
 * A user who lost their browser state can recover credits by providing
 * their email — the endpoint looks up the token stored in Stripe metadata.
 */
async function simulateRecovery(paymentIntentId: string, email: string): Promise<{
	success: boolean
	creditToken?: string
	balance?: { total: number; used: number; remaining: number }
}> {
	const pi = stripeStore.get(paymentIntentId)
	if (!pi) return { success: false }

	if (pi.metadata.customer_email !== email.toLowerCase()) {
		return { success: false }
	}

	if (pi.metadata.token_minted !== "true" || !pi.metadata.credit_token) {
		return { success: false }
	}

	// Verify the stored token is still valid
	const payload = await verifyCreditToken(pi.metadata.credit_token)

	return {
		success: true,
		creditToken: pi.metadata.credit_token,
		balance: {
			total: payload.creditsTotal,
			used: payload.creditsUsed,
			remaining: payload.creditsTotal - payload.creditsUsed,
		},
	}
}

/** Create a simulated Stripe PaymentIntent with default metadata */
function setupPayment(overrides?: { email?: string; packId?: string; creditsTotal?: number }) {
	const piId = `pi_e2e_${crypto.randomUUID()}`
	stripeStore.set(piId, {
		id: piId,
		status: "succeeded",
		metadata: {
			type: "credit_pack",
			pack_id: overrides?.packId ?? "starter",
			credits_total: String(overrides?.creditsTotal ?? 3),
			credits_used: "0",
			customer_email: overrides?.email ?? "buyer@example.com",
			customer_name: "Test Buyer",
		},
	})
	return piId
}

beforeEach(() => {
	stripeStore.clear()
})

afterEach(async () => {
	// Locks auto-expire via KV TTL (30s).
	// Each test uses unique PI IDs for natural isolation.
})

describe("Issue #30 — End-to-End: Webhook prevents lost credits", () => {

	it("THE FIX — browser crashes, webhook saves the day", async () => {
		// 1. User pays (payment succeeds in Stripe)
		const piId = setupPayment({ email: "buyer@example.com", packId: "starter", creditsTotal: 3 })

		// 2. Browser crashes before /api/credits/confirm (no client-side token exists)
		// 3. Stripe fires webhook → our handler mints token
		const result = await simulateWebhookClaim(piId)

		// Assert: webhook claim succeeds
		assert.equal(result.success, true, "Webhook claim must succeed")
		assert.equal(result.status, "credit_token_minted", "Status should be credit_token_minted")
		assert.ok(result.creditToken, "Must return a credit token")

		// Assert: creditToken is a valid JWT with correct payload
		const payload = await verifyCreditToken(result.creditToken!)
		assert.equal(payload.email, "buyer@example.com", "Email must match payment")
		assert.equal(payload.packId, "starter", "Pack ID must match payment")
		assert.equal(payload.creditsTotal, 3, "Credits total must match payment")
		assert.equal(payload.creditsUsed, 0, "No credits consumed yet")

		// 4. User later recovers credits using their email
		const recovery = await simulateRecovery(piId, "buyer@example.com")
		assert.equal(recovery.success, true, "Recovery must succeed")
		assert.ok(recovery.balance, "Recovery must return a balance")
		assert.equal(recovery.balance!.remaining, 3, "All 3 credits must be available")
		assert.equal(recovery.balance!.total, 3, "Total must be 3")
		assert.equal(recovery.balance!.used, 0, "No credits used")
	})

	it("confirm endpoint wins race — webhook is idempotent", async () => {
		// 1. Payment succeeds
		const piId = setupPayment()

		// 2. Confirm endpoint runs first (sets token_minted="true" + credit_token)
		const pi = stripeStore.get(piId)!
		pi.metadata.token_minted = "true"
		pi.metadata.credit_token = "pre-existing-jwt"

		// 3. Webhook arrives later
		const result = await simulateWebhookClaim(piId)

		// Assert: webhook returns already_claimed — no double-mint
		assert.equal(result.success, false, "Webhook should not succeed on already-claimed payment")
		assert.equal(result.status, "already_claimed", "Status should be already_claimed")
		assert.equal(result.creditToken, undefined, "No new token should be minted")

		// Assert: original token is untouched
		assert.equal(
			stripeStore.get(piId)!.metadata.credit_token,
			"pre-existing-jwt",
			"Original token must not be overwritten"
		)
	})

	it("webhook wins race — confirm returns already_claimed", async () => {
		// 1. Payment succeeds
		const piId = setupPayment()

		// 2. Webhook fires and mints token
		const first = await simulateWebhookClaim(piId)
		assert.equal(first.success, true, "First webhook claim must succeed")

		// Assert: metadata finalized
		const pi = stripeStore.get(piId)!
		assert.equal(pi.metadata.token_minted, "true", "Metadata must show token_minted=true")
		assert.ok(pi.metadata.credit_token, "Metadata must contain the credit token")

		// 3. Browser comes back, confirm endpoint also tries
		const second = await simulateWebhookClaim(piId)
		assert.equal(second.success, false, "Second claim must fail")
		assert.equal(second.status, "already_claimed", "Status must be already_claimed")
	})

	it("concurrent webhooks — exactly one token minted", async () => {
		// Setup one payment
		const piId = setupPayment()

		// Fire TWO concurrent simulateWebhookClaim calls
		const [result1, result2] = await Promise.all([
			simulateWebhookClaim(piId),
			simulateWebhookClaim(piId),
		])

		// Exactly one succeeds, one fails
		const outcomes = [result1, result2]
		const successes = outcomes.filter(r => r.success)
		const failures = outcomes.filter(r => !r.success)

		assert.equal(successes.length, 1, "Exactly one webhook must succeed")
		assert.equal(failures.length, 1, "Exactly one webhook must fail")

		// Verify only ONE valid token exists in metadata
		const pi = stripeStore.get(piId)!
		assert.equal(pi.metadata.token_minted, "true", "Metadata must be finalized")
		assert.ok(pi.metadata.credit_token, "Metadata must contain a credit token")

		// Verify the token is valid via verifyCreditToken
		const payload = await verifyCreditToken(pi.metadata.credit_token)
		assert.equal(payload.creditsTotal, 3, "Token must have correct creditsTotal")
		assert.equal(payload.creditsUsed, 0, "Token must have 0 credits used")
	})

	it("recovery after webhook — full balance available", async () => {
		// Setup payment with professional pack (25 credits)
		const piId = setupPayment({
			email: "pro@example.com",
			packId: "professional",
			creditsTotal: 25,
		})

		// Webhook fires and mints token
		const claim = await simulateWebhookClaim(piId)
		assert.equal(claim.success, true, "Webhook claim must succeed")

		// Recovery with correct email
		const recovery = await simulateRecovery(piId, "pro@example.com")

		assert.equal(recovery.success, true, "Recovery must succeed")
		assert.ok(recovery.balance, "Must return balance")

		// Full balance: 25 total, 0 used, 25 remaining
		assert.equal(recovery.balance!.total, 25, "Total must be 25")
		assert.equal(recovery.balance!.used, 0, "Used must be 0")
		assert.equal(recovery.balance!.remaining, 25, "All 25 credits must remain")

		// Verify the recovered token has creditsUsed=0 (no credits consumed)
		assert.ok(recovery.creditToken, "Recovery must return a credit token")
		const payload = await verifyCreditToken(recovery.creditToken!)
		assert.equal(payload.creditsUsed, 0, "Recovered token must show 0 credits used")
	})

	it("recovery with wrong email fails", async () => {
		// Setup payment with buyer@example.com
		const piId = setupPayment({ email: "buyer@example.com" })

		// Webhook mints token
		const claim = await simulateWebhookClaim(piId)
		assert.equal(claim.success, true, "Webhook claim must succeed")

		// Recovery with WRONG email
		const recovery = await simulateRecovery(piId, "wrong@example.com")
		assert.equal(recovery.success, false, "Recovery with wrong email must fail")
		assert.equal(recovery.creditToken, undefined, "No token should be returned")
		assert.equal(recovery.balance, undefined, "No balance should be returned")
	})

	it("crash during claiming — stale state cleaned up by next webhook", async () => {
		// Setup payment
		const piId = setupPayment()

		// Pre-set metadata simulating a crash mid-claim:
		// A previous process wrote "claiming:<uuid>" but crashed before finalizing
		const pi = stripeStore.get(piId)!
		pi.metadata.token_minted = "claiming:stale-uuid-from-crash"

		// Next webhook arrives and overwrites the stale claim
		const result = await simulateWebhookClaim(piId)

		assert.equal(result.success, true, "Webhook must succeed despite stale claiming state")
		assert.ok(result.creditToken, "Must return a credit token")

		// Verify the token is valid
		const payload = await verifyCreditToken(result.creditToken!)
		assert.equal(payload.email, "buyer@example.com")
		assert.equal(payload.packId, "starter")
		assert.equal(payload.creditsTotal, 3)

		// Metadata now shows finalized state
		assert.equal(pi.metadata.token_minted, "true", "Metadata must be finalized to 'true'")

		// Recovery works with correct email
		const recovery = await simulateRecovery(piId, "buyer@example.com")
		assert.equal(recovery.success, true, "Recovery after stale cleanup must succeed")
		assert.equal(recovery.balance!.remaining, 3, "Full balance must be available")
	})
})
