/**
 * Tests for Issue #25 — Credit Double-Spend Defense via Stripe Cross-Check
 *
 * Tests the defense-in-depth layer: when KV state is lost, Stripe metadata
 * acts as the authoritative backup to detect and reject replayed tokens.
 *
 * Since the test environment has no STRIPE_SECRET_KEY, getStripeTokenState
 * always returns { creditsUsed: null, lastConsumedJti: null } — which is
 * exactly the "Stripe unavailable" code path. These tests verify:
 *
 * - getStripeTokenState returns null values when Stripe is not configured
 * - backupCreditUsage returns without error when Stripe is not configured
 * - useCredit succeeds when Stripe is unavailable (fail-open)
 * - useCredit rejects replayed tokens via KV even when Stripe is unavailable
 * - Sequential consumption works correctly with Stripe unavailable
 * - PaymentError has the correct properties
 */

import { describe, it } from "node:test"
import assert from "node:assert/strict"

// Set env BEFORE importing the module that reads it
process.env.JWT_SECRET = "test-secret-key-for-issue-25-min32chars!!"

import {
	mintCreditToken,
	verifyCreditToken,
	useCredit,
	type CreditPayload,
} from "../lib/credits"
import { getStripeTokenState, backupCreditUsage } from "../lib/stripe-credits"
import { PaymentError, AppError } from "../lib/errors"

function makePayload(overrides: Partial<CreditPayload> = {}): CreditPayload {
	return {
		purchaseId: `pi_test_25_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
		email: "test@example.com",
		packId: "trial",
		creditsTotal: 3,
		creditsUsed: 0,
		...overrides,
	}
}

// ---------------------------------------------------------------------------
// Group 1: getStripeTokenState
// ---------------------------------------------------------------------------

describe("Issue #25 — getStripeTokenState", () => {
	it("returns null values when Stripe is not configured", async () => {
		// STRIPE_SECRET_KEY is not set in test environment
		const state = await getStripeTokenState("pi_nonexistent_12345")

		assert.strictEqual(state.creditsUsed, null, "creditsUsed should be null without Stripe")
		assert.strictEqual(state.lastConsumedJti, null, "lastConsumedJti should be null without Stripe")
	})

	it("returns null values for any payment intent ID when Stripe is unavailable", async () => {
		// Even with a realistic-looking PI ID, nulls are returned
		const state = await getStripeTokenState("pi_3QwErTyUiOp1234567890abcd")

		assert.strictEqual(state.creditsUsed, null)
		assert.strictEqual(state.lastConsumedJti, null)
	})
})

// ---------------------------------------------------------------------------
// Group 2: backupCreditUsage
// ---------------------------------------------------------------------------

describe("Issue #25 — backupCreditUsage", () => {
	it("returns without error when Stripe is not configured", async () => {
		// Should not throw — early return when !stripe
		await backupCreditUsage("pi_test", 1, "trial", 3, "test@example.com", "jti-abc-123")
		// No assertion needed — just verifying it doesn't throw
	})

	it("returns without error even with empty parameters when Stripe is unavailable", async () => {
		// Edge case: empty strings should also not throw
		await backupCreditUsage("", 0, "", 0, "", "")
	})
})

// ---------------------------------------------------------------------------
// Group 3: useCredit with Stripe unavailable (fail-open behavior)
// ---------------------------------------------------------------------------

describe("Issue #25 — useCredit with Stripe unavailable", () => {
	it("useCredit succeeds when Stripe is unavailable (fail-open)", async () => {
		// When Stripe returns nulls, useCredit should work normally via KV guard
		const token = await mintCreditToken(makePayload({ creditsTotal: 3, creditsUsed: 0 }))
		const result = await useCredit(token)

		assert.ok(result.newToken, "Should return a new token")
		assert.strictEqual(result.creditsRemaining, 2, "Should have 2 remaining")

		const newPayload = await verifyCreditToken(result.newToken)
		assert.strictEqual(newPayload.creditsUsed, 1)
	})

	it("useCredit rejects replayed token via KV even when Stripe is unavailable", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 3, creditsUsed: 0 }))

		// First use succeeds
		await useCredit(token)

		// Replay should be caught by KV isConsumed check (Stripe is unavailable)
		await assert.rejects(
			() => useCredit(token),
			(err: any) => {
				assert.ok(
					err.message.includes("already consumed"),
					`Expected 'already consumed', got: ${err.message}`
				)
				return true
			}
		)
	})

	it("sequential consumption works correctly with Stripe unavailable", async () => {
		let token = await mintCreditToken(makePayload({ creditsTotal: 3, creditsUsed: 0 }))

		// Use all 3 credits
		const r1 = await useCredit(token)
		assert.strictEqual(r1.creditsRemaining, 2)

		const r2 = await useCredit(r1.newToken)
		assert.strictEqual(r2.creditsRemaining, 1)

		const r3 = await useCredit(r2.newToken)
		assert.strictEqual(r3.creditsRemaining, 0)

		// 4th attempt should fail — no credits remaining
		await assert.rejects(
			() => useCredit(r3.newToken),
			(err: any) => {
				assert.ok(
					err.publicMessage?.includes("consumed") ?? err.message.includes("consumed"),
					`Expected credit exhaustion error, got: ${err.publicMessage ?? err.message}`
				)
				return true
			}
		)
	})

	it("resolvedCreditsUsed matches payload when Stripe returns nulls", async () => {
		// When Stripe is unavailable, resolvedCreditsUsed should equal the JWT's creditsUsed
		const token = await mintCreditToken(makePayload({ creditsTotal: 5, creditsUsed: 2 }))
		const result = await useCredit(token)

		assert.strictEqual(result.resolvedCreditsUsed, 2, "Should resolve to JWT's creditsUsed of 2")
		assert.strictEqual(result.creditsRemaining, 2, "5 total - (2+1) used = 2 remaining")
	})
})

// ---------------------------------------------------------------------------
// Group 4: PaymentError
// ---------------------------------------------------------------------------

describe("Issue #25 — PaymentError", () => {
	it("PaymentError has statusCode 500", () => {
		const error = new PaymentError("test payment error")
		assert.strictEqual(error.statusCode, 500)
		assert.ok(error.message.includes("test payment error"))
	})

	it("PaymentError is an instance of Error", () => {
		const error = new PaymentError("test")
		assert.ok(error instanceof Error)
	})

	it("PaymentError is an instance of AppError", () => {
		const error = new PaymentError("test")
		assert.ok(error instanceof AppError)
	})

	it("PaymentError has a user-friendly publicMessage", () => {
		const error = new PaymentError("internal details with secrets")
		assert.strictEqual(
			error.publicMessage,
			"Payment processing error. Please try again later."
		)
		assert.ok(!error.publicMessage.includes("secrets"), "Public message should not contain internal details")
	})

	it("PaymentError has a unique internalId", () => {
		const err1 = new PaymentError("first")
		const err2 = new PaymentError("second")

		assert.ok(err1.internalId, "Should have an internalId")
		assert.ok(err2.internalId, "Should have an internalId")
		assert.notStrictEqual(err1.internalId, err2.internalId, "Each error should have a unique internalId")
	})

	it("PaymentError has name property set to 'PaymentError'", () => {
		const error = new PaymentError("test")
		assert.strictEqual(error.name, "PaymentError")
	})
})
