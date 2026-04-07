/**
 * Tests for Stripe cross-check feature in the credit system
 *
 * Validates the integration between Stripe PaymentIntent metadata
 * and JWT credit tokens for replay detection and recovery.
 *
 * The Stripe cross-check is the safety net when KV state is lost
 * (cold start / outage). Stripe metadata acts as the server-side
 * source of truth for credits_used.
 *
 * Mock strategy: Only external services are mocked (Stripe SDK, Vercel KV).
 * The actual credit logic (stripe-credits.ts, credits.ts) runs for real,
 * ensuring maximum code-path coverage.
 *
 * IMPORTANT: JWT_SECRET and STRIPE_SECRET_KEY must be set before any imports.
 */

// ─── Environment setup (BEFORE any imports) ─────────────────────────

process.env.JWT_SECRET = "test-secret-for-stripe-crosscheck"
process.env.STRIPE_SECRET_KEY = "sk_test_fake_for_crosscheck_tests"

// ─── Mocks ──────────────────────────────────────────────────────────
// Mock the Stripe SDK constructor — the returned instance is shared by
// stripe-credits.ts (module-level `stripe` const) so both
// getStripeCreditsUsed and getStripeTokenState are controlled through
// mockRetrieve.  backupCreditUsage additionally uses mockUpdate.

const mockRetrieve = jest.fn()
const mockUpdate = jest.fn()

jest.mock("stripe", () => {
	return jest.fn().mockImplementation(() => ({
		paymentIntents: {
			retrieve: mockRetrieve,
			update: mockUpdate,
			list: jest.fn().mockResolvedValue({ data: [] }),
		},
	}))
})

// Mock @vercel/kv so kv.ts falls back to in-memory Maps (no Redis needed).
jest.mock("@vercel/kv", () => ({
	kv: {
		ping: jest.fn().mockRejectedValue(new Error("KV unavailable in test")),
		incr: jest.fn().mockResolvedValue(1),
		expire: jest.fn().mockResolvedValue(true),
		setnx: jest.fn().mockResolvedValue(1),
		set: jest.fn().mockResolvedValue("OK"),
		exists: jest.fn().mockResolvedValue(0),
		get: jest.fn().mockResolvedValue(null),
		del: jest.fn().mockResolvedValue(0),
	},
}))

// ─── Imports (AFTER env + mocks) ────────────────────────────────────

import {
	getStripeCreditsUsed,
	backupCreditUsage,
} from "../lib/stripe-credits"
import {
	mintCreditToken,
	useCredit,
	verifyCreditToken,
	type CreditPayload,
} from "../lib/credits"

// ─── Helpers ────────────────────────────────────────────────────────

function makePayload(overrides: Partial<CreditPayload> = {}): CreditPayload {
	return {
		purchaseId: `pi_crosscheck_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
		email: "crosscheck-test@example.com",
		packId: "trial",
		creditsTotal: 5,
		creditsUsed: 0,
		...overrides,
	}
}

/** Convenience builder for Stripe PaymentIntent metadata in tests */
function stripeMetadata(overrides: Record<string, string> = {}): Record<string, string> {
	return {
		credits_used: "0",
		last_consumed_jti: "unrelated-jti",
		...overrides,
	}
}

// ═══════════════════════════════════════════════════════════════════════
// Test Group 1: getStripeCreditsUsed() unit tests
// ═══════════════════════════════════════════════════════════════════════

describe("getStripeCreditsUsed()", () => {
	beforeEach(() => {
		jest.clearAllMocks()
	})

	it("returns credits_used number from PaymentIntent metadata", async () => {
		mockRetrieve.mockResolvedValue({
			id: "pi_test_123",
			metadata: stripeMetadata({ credits_used: "3" }),
		})

		const result = await getStripeCreditsUsed("pi_test_123")

		expect(result).toBe(3)
	})

	it("returns null when PaymentIntent not found (Stripe throws error)", async () => {
		mockRetrieve.mockRejectedValue(
			new Error("No such payment_intent: pi_nonexistent")
		)

		const result = await getStripeCreditsUsed("pi_nonexistent")

		expect(result).toBeNull()
	})

	it("returns null when metadata doesn't have credits_used field", async () => {
		mockRetrieve.mockResolvedValue({
			id: "pi_test_456",
			metadata: { type: "credit_pack" },
		})

		const result = await getStripeCreditsUsed("pi_test_456")

		expect(result).toBeNull()
	})

	it("returns null when metadata.credits_used is not a valid number", async () => {
		mockRetrieve.mockResolvedValue({
			id: "pi_test_789",
			metadata: { credits_used: "not-a-number" },
		})

		const result = await getStripeCreditsUsed("pi_test_789")

		expect(result).toBeNull()
	})
})

// ═══════════════════════════════════════════════════════════════════════
// Test Group 2: useCredit() with Stripe cross-check
//
// useCredit() in credits.ts calls getStripeTokenState() which also
// uses stripe.paymentIntents.retrieve.  By controlling mockRetrieve
// we control both the creditsUsed and lastConsumedJti values that
// useCredit sees — no module-level spy hacks needed.
// ═══════════════════════════════════════════════════════════════════════

describe("useCredit() with Stripe cross-check", () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.spyOn(console, "warn").mockImplementation(() => {})
		jest.spyOn(console, "error").mockImplementation(() => {})
	})

	afterEach(() => {
		jest.restoreAllMocks()
	})

	it("normal path: Stripe matches JWT creditsUsed → proceeds, returns new token with creditsUsed + 1", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		// Stripe agrees with JWT
		mockRetrieve.mockResolvedValue({
			id: decoded.purchaseId,
			metadata: stripeMetadata({ credits_used: "2" }),
		})

		const result = await useCredit(token)

		expect(result.resolvedCreditsUsed).toBe(2)
		expect(result.creditsRemaining).toBe(2) // 5 - (2 + 1)

		const newPayload = await verifyCreditToken(result.newToken)
		expect(newPayload.creditsUsed).toBe(3) // 2 + 1
	})

	it("replay detected: Stripe creditsUsed > JWT creditsUsed → resolves to Stripe count, mints with stripeCreditsUsed + 1", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 1 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		// Stripe says 3 used, JWT says 1 — replay detected
		mockRetrieve.mockResolvedValue({
			id: decoded.purchaseId,
			metadata: stripeMetadata({ credits_used: "3" }),
		})

		const result = await useCredit(token)

		// useCredit resolved to Stripe's authoritative count
		expect(result.resolvedCreditsUsed).toBe(3)
		expect(result.creditsRemaining).toBe(1) // 5 - (3 + 1)

		// New token has the corrected count
		const newPayload = await verifyCreditToken(result.newToken)
		expect(newPayload.creditsUsed).toBe(4) // resolved 3 + 1
	})

	it("exhausted via replay: Stripe creditsUsed >= creditsTotal → throws AppError with 'All credits already consumed'", async () => {
		const payload = makePayload({ creditsTotal: 3, creditsUsed: 1 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		// Stripe says all 3 used, JWT says 1 — exhausted via replay
		mockRetrieve.mockResolvedValue({
			id: decoded.purchaseId,
			metadata: stripeMetadata({ credits_used: "3" }),
		})

		await expect(useCredit(token)).rejects.toThrow(
			"All credits already consumed"
		)
	})

	it("Stripe unavailable (returns null): falls through to KV-only path, uses JWT creditsUsed", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)

		// Stripe throws → getStripeTokenState returns { creditsUsed: null, lastConsumedJti: null }
		mockRetrieve.mockRejectedValue(new Error("Stripe connection timeout"))

		const result = await useCredit(token)

		// Falls through to JWT value — no Stripe authority available
		expect(result.resolvedCreditsUsed).toBe(2)
		expect(result.creditsRemaining).toBe(2) // 5 - (2 + 1)

		const newPayload = await verifyCreditToken(result.newToken)
		expect(newPayload.creditsUsed).toBe(3) // JWT 2 + 1
	})

	it("Stripe behind JWT: Stripe creditsUsed < JWT creditsUsed → uses JWT count", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 3 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		// Stripe says 1 used (stale), JWT says 3 (current) — JWT wins
		mockRetrieve.mockResolvedValue({
			id: decoded.purchaseId,
			metadata: stripeMetadata({ credits_used: "1" }),
		})

		const result = await useCredit(token)

		// JWT value is authoritative when it's ahead of Stripe
		expect(result.resolvedCreditsUsed).toBe(3)
		expect(result.creditsRemaining).toBe(1) // 5 - (3 + 1)

		const newPayload = await verifyCreditToken(result.newToken)
		expect(newPayload.creditsUsed).toBe(4) // JWT 3 + 1
	})

	// ── Exact JTI replay detection (new feature) ──────────────────────

	it("exact JTI replay: Stripe lastConsumedJti matches current token jti → throws 'already been consumed'", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		// Stripe says this EXACT JTI was already consumed
		mockRetrieve.mockResolvedValue({
			id: decoded.purchaseId,
			metadata: stripeMetadata({
				credits_used: "3",
				last_consumed_jti: decoded.jti, // matches the token we're about to use
			}),
		})

		await expect(useCredit(token)).rejects.toThrow("already been consumed")
	})

	it("exact JTI replay: different JTI on Stripe → passes JTI check, proceeds to credits check", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		// Stripe shows a different JTI was consumed — this is a different token
		mockRetrieve.mockResolvedValue({
			id: decoded.purchaseId,
			metadata: stripeMetadata({
				credits_used: "3",
				last_consumed_jti: "different-jti-from-previous-request",
			}),
		})

		// Should NOT throw JTI replay, but credits replay resolves to Stripe count
		const result = await useCredit(token)
		expect(result.creditsRemaining).toBe(1) // 5 - (3+1) = 1
		const newPayload = await verifyCreditToken(result.newToken)
		expect(newPayload.creditsUsed).toBe(4) // 3 (Stripe) + 1
	})

	it("exact JTI replay: lastConsumedJti is null → skips JTI check, proceeds normally", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		// Stripe has no JTI tracking yet (pre-migration data)
		mockRetrieve.mockResolvedValue({
			id: decoded.purchaseId,
			metadata: {
				credits_used: "2",
				// last_consumed_jti intentionally absent → null
			},
		})

		const result = await useCredit(token)
		expect(result.creditsRemaining).toBe(2) // 5 - (2+1) = 2
	})
})

// ═══════════════════════════════════════════════════════════════════════
// Test Group 3: backupCreditUsage writes correct resolved creditsUsed
//
// After replay detection, the route handler calls backupCreditUsage
// with the RESOLVED creditsUsed (from Stripe), not the stale JWT value.
// These tests verify the full round-trip: useCredit resolves →
// backupCreditUsage writes the correct value to Stripe.
// ═══════════════════════════════════════════════════════════════════════

describe("backupCreditUsage writes correct resolved creditsUsed", () => {
	beforeEach(() => {
		jest.clearAllMocks()
		jest.spyOn(console, "warn").mockImplementation(() => {})
		jest.spyOn(console, "error").mockImplementation(() => {})
	})

	afterEach(() => {
		jest.restoreAllMocks()
	})

	it("after replay detection, backupCreditUsage is called with the RESOLVED value (not stale JWT value)", async () => {
		const piId = `pi_crosscheck_backup_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
		const payload = makePayload({
			purchaseId: piId,
			creditsTotal: 5,
			creditsUsed: 1,
		})
		const token = await mintCreditToken(payload)

		// Phase 1: useCredit detects replay — Stripe says 3, JWT says 1
		mockRetrieve.mockResolvedValue({
			id: piId,
			metadata: stripeMetadata({ credits_used: "3" }),
		})

		const result = await useCredit(token)

		// useCredit resolved to Stripe's authoritative count (3), NOT stale JWT (1)
		expect(result.resolvedCreditsUsed).toBe(3)

		// New token carries the corrected value
		const newPayload = await verifyCreditToken(result.newToken)
		expect(newPayload.creditsUsed).toBe(4) // resolved 3 + 1

		// Phase 2: Route handler calls backupCreditUsage with the RESOLVED value
		// Set up CAS read to return current Stripe state (credits_used=3)
		mockRetrieve.mockResolvedValue({
			id: piId,
			metadata: stripeMetadata({ credits_used: "3" }),
		})
		mockUpdate.mockResolvedValue({ id: piId })

		const backupResult = await backupCreditUsage(
			piId,
			newPayload.creditsUsed, // 4 — the resolved + 1 value
			newPayload.packId,
			newPayload.creditsTotal,
			newPayload.email,
			newPayload.jti,
		)

		expect(backupResult.ok).toBe(true)

		// Verify Stripe update was called with the CORRECT resolved count
		expect(mockUpdate).toHaveBeenCalledWith(
			piId,
			expect.objectContaining({
				metadata: expect.objectContaining({
					credits_used: "4",        // resolved (3) + 1, NOT stale (1) + 1
					credits_total: "5",
					pack_id: newPayload.packId,
					customer_email: newPayload.email,
					last_consumed_jti: newPayload.jti,
				}),
			}),
		)
	})

	it("without replay, backupCreditUsage writes JWT-based count correctly", async () => {
		const piId = `pi_crosscheck_normal_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
		const payload = makePayload({
			purchaseId: piId,
			creditsTotal: 5,
			creditsUsed: 0,
		})
		const token = await mintCreditToken(payload)

		// No replay — Stripe agrees with JWT
		mockRetrieve.mockResolvedValue({
			id: piId,
			metadata: stripeMetadata({ credits_used: "0" }),
		})

		const result = await useCredit(token)

		expect(result.resolvedCreditsUsed).toBe(0)

		const newPayload = await verifyCreditToken(result.newToken)
		expect(newPayload.creditsUsed).toBe(1)

		// backupCreditUsage with normal count
		mockRetrieve.mockResolvedValue({
			id: piId,
			metadata: stripeMetadata({ credits_used: "0" }),
		})
		mockUpdate.mockResolvedValue({ id: piId })

		await backupCreditUsage(
			piId,
			newPayload.creditsUsed, // 1
			newPayload.packId,
			newPayload.creditsTotal,
			newPayload.email,
			newPayload.jti,
		)

		expect(mockUpdate).toHaveBeenCalledWith(
			piId,
			expect.objectContaining({
				metadata: expect.objectContaining({
					credits_used: "1",
				}),
			}),
		)
	})
})
