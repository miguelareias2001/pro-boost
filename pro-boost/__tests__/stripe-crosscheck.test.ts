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
 * Since tsx hoists ESM imports, we use dynamic require() to control load order.
 */

import { describe, it, beforeEach, afterEach } from "node:test"
import assert from "node:assert/strict"

// ─── Environment setup (BEFORE loading modules under test) ──────────

process.env.JWT_SECRET = "test-secret-for-stripe-crosscheck"
process.env.STRIPE_SECRET_KEY = "sk_test_fake_for_crosscheck_tests"

// ─── Mock infrastructure ────────────────────────────────────────────

interface MockPaymentIntent {
	id: string
	metadata: Record<string, string>
}

/** Shared mutable state for mock Stripe responses */
const mockStripeStore = {
	retrievedPi: null as MockPaymentIntent | null,
	shouldThrow: false,
	throwMessage: "Stripe connection timeout",
	updateCalls: [] as Array<{ id: string; metadata: Record<string, string> }>,
	reset() {
		this.retrievedPi = null
		this.shouldThrow = false
		this.throwMessage = "Stripe connection timeout"
		this.updateCalls = []
	},
}

function createMockStripe() {
	return {
		paymentIntents: {
			retrieve: async (id: string) => {
				if (mockStripeStore.shouldThrow) {
					throw new Error(mockStripeStore.throwMessage)
				}
				if (!mockStripeStore.retrievedPi) {
					throw new Error(`No such payment_intent: ${id}`)
				}
				return { ...mockStripeStore.retrievedPi, id }
			},
			update: async (id: string, params: { metadata: Record<string, string> }) => {
				mockStripeStore.updateCalls.push({ id, metadata: { ...params.metadata } })
				return { id }
			},
			list: async () => ({ data: [] }),
		},
	}
}

// ─── Module require interception (must run before require of target modules) ─

import Module from "module"
const _originalRequire = Module.prototype.require

// eslint-disable-next-line @typescript-eslint/no-explicit-any
Module.prototype.require = function (id: string): any {
	if (id === "stripe") {
		// Return a mock constructor that creates our controllable Stripe instance
		return function MockStripe(_key: string, _opts: any) {
			return createMockStripe()
		}
	}
	if (id === "@vercel/kv") {
		return {
			kv: {
				ping: async () => { throw new Error("KV unavailable in test") },
				incr: async () => 1,
				expire: async () => true,
				setnx: async () => 1,
				set: async () => "OK",
				exists: async () => 0,
				get: async () => null,
				del: async () => 0,
			},
		}
	}
	return _originalRequire.apply(this, [id] as any)
}

// ─── Dynamic imports of modules under test ──────────────────────────
// Using require() instead of import to ensure mocks are in place first.
// tsx handles .ts files in require() just fine.

const {
	getStripeCreditsUsed,
	backupCreditUsage,
} = require("../lib/stripe-credits") as typeof import("../lib/stripe-credits")

const {
	mintCreditToken,
	useCredit,
	verifyCreditToken,
} = require("../lib/credits") as typeof import("../lib/credits")

type CreditPayload = import("../lib/credits").CreditPayload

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

function stripeMetadata(overrides: Record<string, string> = {}): Record<string, string> {
	return {
		credits_used: "0",
		last_consumed_jti: "unrelated-jti",
		...overrides,
	}
}

function mockRetrieveReturns(id: string, metadata: Record<string, string>) {
	mockStripeStore.retrievedPi = { id, metadata }
	mockStripeStore.shouldThrow = false
}

function mockRetrieveThrows(message: string = "Stripe connection timeout") {
	mockStripeStore.shouldThrow = true
	mockStripeStore.throwMessage = message
}

// Console suppression for cleaner test output
const _originalWarn = console.warn
const _originalError = console.error
function suppressConsole() {
	console.warn = (..._args: any[]) => {}
	console.error = (..._args: any[]) => {}
}
function restoreConsole() {
	console.warn = _originalWarn
	console.error = _originalError
}

// ═══════════════════════════════════════════════════════════════════════
// Test Group 1: getStripeCreditsUsed() unit tests
// ═══════════════════════════════════════════════════════════════════════

describe("getStripeCreditsUsed()", () => {
	beforeEach(() => {
		mockStripeStore.reset()
	})

	it("returns credits_used number from PaymentIntent metadata", async () => {
		mockRetrieveReturns("pi_test_123", stripeMetadata({ credits_used: "3" }))

		const result = await getStripeCreditsUsed("pi_test_123")

		assert.strictEqual(result, 3)
	})

	it("returns null when PaymentIntent not found (Stripe throws error)", async () => {
		mockStripeStore.retrievedPi = null
		mockStripeStore.shouldThrow = false

		const result = await getStripeCreditsUsed("pi_nonexistent")

		assert.strictEqual(result, null)
	})

	it("returns null when metadata doesn't have credits_used field", async () => {
		mockRetrieveReturns("pi_test_456", { type: "credit_pack" })

		const result = await getStripeCreditsUsed("pi_test_456")

		assert.strictEqual(result, null)
	})

	it("returns null when metadata.credits_used is not a valid number", async () => {
		mockRetrieveReturns("pi_test_789", { credits_used: "not-a-number" })

		const result = await getStripeCreditsUsed("pi_test_789")

		assert.strictEqual(result, null)
	})
})

// ═══════════════════════════════════════════════════════════════════════
// Test Group 2: useCredit() with Stripe cross-check
// ═══════════════════════════════════════════════════════════════════════

describe("useCredit() with Stripe cross-check", () => {
	beforeEach(() => {
		mockStripeStore.reset()
		suppressConsole()
	})

	afterEach(() => {
		restoreConsole()
	})

	it("normal path: Stripe matches JWT creditsUsed → proceeds, returns new token with creditsUsed + 1", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		mockRetrieveReturns(decoded.purchaseId, stripeMetadata({ credits_used: "2" }))

		const result = await useCredit(token)

		assert.strictEqual(result.resolvedCreditsUsed, 2)
		assert.strictEqual(result.creditsRemaining, 2)

		const newPayload = await verifyCreditToken(result.newToken)
		assert.strictEqual(newPayload.creditsUsed, 3)
	})

	it("replay detected: Stripe creditsUsed > JWT creditsUsed → resolves to Stripe count, mints with stripeCreditsUsed + 1", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 1 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		mockRetrieveReturns(decoded.purchaseId, stripeMetadata({ credits_used: "3" }))

		const result = await useCredit(token)

		assert.strictEqual(result.resolvedCreditsUsed, 3)
		assert.strictEqual(result.creditsRemaining, 1)

		const newPayload = await verifyCreditToken(result.newToken)
		assert.strictEqual(newPayload.creditsUsed, 4)
	})

	it("exhausted via replay: Stripe creditsUsed >= creditsTotal → throws AppError with 'All credits already consumed'", async () => {
		const payload = makePayload({ creditsTotal: 3, creditsUsed: 1 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		mockRetrieveReturns(decoded.purchaseId, stripeMetadata({ credits_used: "3" }))

		await assert.rejects(
			() => useCredit(token),
			(err: any) => {
				assert.ok(
					err.message.includes("All credits already consumed"),
					`Expected 'All credits already consumed', got: ${err.message}`
				)
				return true
			}
		)
	})

	it("Stripe unavailable (returns null): falls through to KV-only path, uses JWT creditsUsed", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)

		mockRetrieveThrows("Stripe connection timeout")

		const result = await useCredit(token)

		assert.strictEqual(result.resolvedCreditsUsed, 2)
		assert.strictEqual(result.creditsRemaining, 2)

		const newPayload = await verifyCreditToken(result.newToken)
		assert.strictEqual(newPayload.creditsUsed, 3)
	})

	it("Stripe behind JWT: Stripe creditsUsed < JWT creditsUsed → uses JWT count", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 3 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		mockRetrieveReturns(decoded.purchaseId, stripeMetadata({ credits_used: "1" }))

		const result = await useCredit(token)

		assert.strictEqual(result.resolvedCreditsUsed, 3)
		assert.strictEqual(result.creditsRemaining, 1)

		const newPayload = await verifyCreditToken(result.newToken)
		assert.strictEqual(newPayload.creditsUsed, 4)
	})

	it("exact JTI replay: Stripe lastConsumedJti matches current token jti → throws 'already been consumed'", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		mockRetrieveReturns(decoded.purchaseId, stripeMetadata({
			credits_used: "3",
			last_consumed_jti: decoded.jti,
		}))

		await assert.rejects(
			() => useCredit(token),
			(err: any) => {
				assert.ok(
					err.message.includes("already been consumed"),
					`Expected 'already been consumed', got: ${err.message}`
				)
				return true
			}
		)
	})

	it("exact JTI replay: different JTI on Stripe → passes JTI check, proceeds to credits check", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		mockRetrieveReturns(decoded.purchaseId, stripeMetadata({
			credits_used: "3",
			last_consumed_jti: "different-jti-from-previous-request",
		}))

		const result = await useCredit(token)
		assert.strictEqual(result.creditsRemaining, 1)
		const newPayload = await verifyCreditToken(result.newToken)
		assert.strictEqual(newPayload.creditsUsed, 4)
	})

	it("exact JTI replay: lastConsumedJti is null → skips JTI check, proceeds normally", async () => {
		const payload = makePayload({ creditsTotal: 5, creditsUsed: 2 })
		const token = await mintCreditToken(payload)
		const decoded = await verifyCreditToken(token)

		mockRetrieveReturns(decoded.purchaseId, {
			credits_used: "2",
		})

		const result = await useCredit(token)
		assert.strictEqual(result.creditsRemaining, 2)
	})
})

// ═══════════════════════════════════════════════════════════════════════
// Test Group 3: backupCreditUsage writes correct resolved creditsUsed
// ═══════════════════════════════════════════════════════════════════════

describe("backupCreditUsage writes correct resolved creditsUsed", () => {
	beforeEach(() => {
		mockStripeStore.reset()
		suppressConsole()
	})

	afterEach(() => {
		restoreConsole()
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
		mockRetrieveReturns(piId, stripeMetadata({ credits_used: "3" }))

		const result = await useCredit(token)

		assert.strictEqual(result.resolvedCreditsUsed, 3)

		const newPayload = await verifyCreditToken(result.newToken)
		assert.strictEqual(newPayload.creditsUsed, 4)

		// Phase 2: backupCreditUsage with the RESOLVED value
		mockRetrieveReturns(piId, stripeMetadata({ credits_used: "3" }))

		const backupResult = await backupCreditUsage(
			piId,
			newPayload.creditsUsed,
			newPayload.packId,
			newPayload.creditsTotal,
			newPayload.email,
			newPayload.jti,
		)

		assert.strictEqual(backupResult.ok, true)

		// Verify Stripe update was called with the CORRECT resolved count
		assert.strictEqual(mockStripeStore.updateCalls.length, 1)
		const updateCall = mockStripeStore.updateCalls[0]
		assert.strictEqual(updateCall.id, piId)
		assert.strictEqual(updateCall.metadata.credits_used, "4")
		assert.strictEqual(updateCall.metadata.credits_total, "5")
		assert.strictEqual(updateCall.metadata.pack_id, newPayload.packId)
		assert.strictEqual(updateCall.metadata.customer_email, newPayload.email)
		assert.strictEqual(updateCall.metadata.last_consumed_jti, newPayload.jti)
	})

	it("without replay, backupCreditUsage writes JWT-based count correctly", async () => {
		const piId = `pi_crosscheck_normal_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
		const payload = makePayload({
			purchaseId: piId,
			creditsTotal: 5,
			creditsUsed: 0,
		})
		const token = await mintCreditToken(payload)

		mockRetrieveReturns(piId, stripeMetadata({ credits_used: "0" }))

		const result = await useCredit(token)

		assert.strictEqual(result.resolvedCreditsUsed, 0)

		const newPayload = await verifyCreditToken(result.newToken)
		assert.strictEqual(newPayload.creditsUsed, 1)

		mockRetrieveReturns(piId, stripeMetadata({ credits_used: "0" }))

		await backupCreditUsage(
			piId,
			newPayload.creditsUsed,
			newPayload.packId,
			newPayload.creditsTotal,
			newPayload.email,
			newPayload.jti,
		)

		assert.strictEqual(mockStripeStore.updateCalls.length, 1)
		assert.strictEqual(
			mockStripeStore.updateCalls[0].metadata.credits_used,
			"1",
		)
	})
})
