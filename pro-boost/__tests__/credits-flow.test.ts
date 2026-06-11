/**
 * Integration tests for the credit consumption flow
 *
 * Tests the core credit JWT lifecycle: mint → verify → use → replace.
 * This is the primary test suite for Issue #28:
 * "Credit Consumed Before AI Work Completes — No Rollback on Failure"
 *
 * The fix ensures credits are consumed AFTER AI work succeeds,
 * and race conditions between concurrent requests are handled gracefully.
 *
 * IMPORTANT: JWT_SECRET must be set before importing credits module.
 */

import { describe, it, beforeEach } from "node:test"
import assert from "node:assert/strict"

// Set env BEFORE importing the module that reads it
process.env.JWT_SECRET = "test-secret-key-for-issue-28-tests-min32ch"

import {
	mintCreditToken,
	verifyCreditToken,
	useCredit,
	getReplacementCreditToken,
	getCreditBalance,
	type CreditPayload,
} from "../lib/credits"
import { isConsumed, markConsumed, getReplacementToken } from "../lib/consumed-tokens"

// Helper: create a standard credit payload for testing
function makePayload(overrides: Partial<CreditPayload> = {}): CreditPayload {
	return {
		purchaseId: `pi_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
		email: "test@example.com",
		packId: "trial",
		creditsTotal: 3,
		creditsUsed: 0,
		...overrides,
	}
}

describe("Issue #28 — Credit Flow: Happy Path", () => {
	it("mints a valid credit token", async () => {
		const payload = makePayload()
		const token = await mintCreditToken(payload)

		assert.ok(typeof token === "string", "Token should be a string")
		assert.ok(token.length > 50, "Token should be a non-trivial JWT string")

		const decoded = await verifyCreditToken(token)
		assert.strictEqual(decoded.purchaseId, payload.purchaseId)
		assert.strictEqual(decoded.email, payload.email)
		assert.strictEqual(decoded.packId, payload.packId)
		assert.strictEqual(decoded.creditsTotal, payload.creditsTotal)
		assert.strictEqual(decoded.creditsUsed, payload.creditsUsed)
		assert.ok(decoded.jti, "Decoded token should have a JTI")
	})

	it("useCredit increments creditsUsed and returns a new token", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 3, creditsUsed: 0 }))

		const result = await useCredit(token)

		assert.ok(result.newToken, "Should return a new token")
		assert.strictEqual(result.creditsRemaining, 2, "Should have 2 credits remaining (3-1)")

		const newPayload = await verifyCreditToken(result.newToken)
		assert.strictEqual(newPayload.creditsUsed, 1, "New token should show creditsUsed = 1")
		assert.strictEqual(newPayload.creditsTotal, 3, "creditsTotal should remain unchanged")
	})
})

describe("Issue #28 — Credit Flow: Balance Exhaustion", () => {
	it("throws 'No credits remaining' when creditsUsed === creditsTotal", async () => {
		const token = await mintCreditToken(makePayload({
			creditsTotal: 1,
			creditsUsed: 1,
		}))

		await assert.rejects(
			() => useCredit(token),
			(err: any) => {
				assert.ok(
					err.publicMessage?.includes("consumed") ?? err.message.includes("No credits remaining"),
					`Error should mention credits exhaustion, got: ${err.publicMessage ?? err.message}`
				)
				return true
			}
		)
	})

	it("throws 'No credits remaining' when all credits are used up sequentially", async () => {
		let token = await mintCreditToken(makePayload({ creditsTotal: 2, creditsUsed: 0 }))

		// Use first credit
		const result1 = await useCredit(token)
		assert.strictEqual(result1.creditsRemaining, 1)

		// Use second credit
		const result2 = await useCredit(result1.newToken)
		assert.strictEqual(result2.creditsRemaining, 0)

		// Third attempt should fail
		await assert.rejects(
			() => useCredit(result2.newToken),
			(err: any) => {
				assert.ok(
					err.publicMessage?.includes("consumed") ?? err.message.includes("No credits remaining"),
					`Expected credits exhaustion message, got: ${err.publicMessage ?? err.message}`
				)
				return true
			}
		)
	})
})

describe("Issue #28 — Credit Flow: Double-Spend Protection", () => {
	it("rejects second useCredit call with the same token (double-spend)", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 5, creditsUsed: 0 }))

		// First use succeeds
		const result1 = await useCredit(token)
		assert.ok(result1.newToken, "First use should succeed")

		// Second use of the SAME token should fail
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

	it("marks the original token as consumed in the consumed-tokens map", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 5, creditsUsed: 0 }))
		const payload = await verifyCreditToken(token)

		assert.strictEqual(await isConsumed(payload.jti), false, "Should not be consumed yet")

		await useCredit(token)

		assert.strictEqual(await isConsumed(payload.jti), true, "Should be consumed after useCredit")
	})
})

describe("Issue #28 — Credit Flow: Replacement Token Recovery", () => {
	it("getReplacementCreditToken returns the winner's token after race condition", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 5, creditsUsed: 0 }))

		// Simulate the winning request consuming the credit
		const result = await useCredit(token)

		// The losing request tries to get the replacement token
		const replacement = await getReplacementCreditToken(token)

		assert.strictEqual(
			replacement,
			result.newToken,
			"Replacement should be the winning request's new token"
		)
	})

	it("getReplacementCreditToken returns null when no replacement exists", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 5, creditsUsed: 0 }))

		// Token was never consumed — no replacement
		const replacement = await getReplacementCreditToken(token)

		assert.strictEqual(replacement, null, "Should return null for unconsumed token")
	})

	it("getReplacementCreditToken returns null for an invalid token", async () => {
		const replacement = await getReplacementCreditToken("not-a-valid-jwt")

		assert.strictEqual(replacement, null, "Should return null for invalid token")
	})
})

describe("Issue #28 — Credit Flow: Token Chain Integrity", () => {
	it("new token's creditsUsed is exactly old+1 after useCredit", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 10, creditsUsed: 3 }))

		const result = await useCredit(token)
		const newPayload = await verifyCreditToken(result.newToken)

		assert.strictEqual(newPayload.creditsUsed, 4, "creditsUsed should be 3 + 1 = 4")
		assert.strictEqual(newPayload.creditsTotal, 10, "creditsTotal should remain 10")
	})

	it("preserves all payload fields through useCredit", async () => {
		const original = makePayload({
			purchaseId: "pi_preserve_test",
			email: "chain@example.com",
			packId: "professional",
			creditsTotal: 25,
			creditsUsed: 7,
		})

		const token = await mintCreditToken(original)
		const result = await useCredit(token)
		const newPayload = await verifyCreditToken(result.newToken)

		assert.strictEqual(newPayload.purchaseId, original.purchaseId, "purchaseId preserved")
		assert.strictEqual(newPayload.email, original.email, "email preserved")
		assert.strictEqual(newPayload.packId, original.packId, "packId preserved")
		assert.strictEqual(newPayload.creditsTotal, original.creditsTotal, "creditsTotal preserved")
		assert.strictEqual(newPayload.creditsUsed, original.creditsUsed + 1, "creditsUsed incremented")
	})
})

describe("Issue #28 — Credit Flow: Multiple Sequential Consumptions", () => {
	it("uses all credits one by one, verifying each increment", async () => {
		const totalCredits = 5
		let token = await mintCreditToken(makePayload({
			creditsTotal: totalCredits,
			creditsUsed: 0,
		}))

		for (let i = 0; i < totalCredits; i++) {
			const result = await useCredit(token)
			const payload = await verifyCreditToken(result.newToken)

			assert.strictEqual(
				payload.creditsUsed,
				i + 1,
				`After use ${i + 1}, creditsUsed should be ${i + 1}`
			)
			assert.strictEqual(
				result.creditsRemaining,
				totalCredits - i - 1,
				`After use ${i + 1}, remaining should be ${totalCredits - i - 1}`
			)

			token = result.newToken
		}

		// Verify balance is exhausted
		const balance = await getCreditBalance(token)
		assert.strictEqual(balance.total, totalCredits)
		assert.strictEqual(balance.used, totalCredits)
		assert.strictEqual(balance.remaining, 0)
	})
})

describe("Issue #28 — Credit Flow: getCreditBalance", () => {
	it("returns correct balance for fresh token", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 10, creditsUsed: 0 }))

		const balance = await getCreditBalance(token)

		assert.strictEqual(balance.total, 10)
		assert.strictEqual(balance.used, 0)
		assert.strictEqual(balance.remaining, 10)
	})

	it("returns correct balance after partial use", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 10, creditsUsed: 3 }))

		const balance = await getCreditBalance(token)

		assert.strictEqual(balance.total, 10)
		assert.strictEqual(balance.used, 3)
		assert.strictEqual(balance.remaining, 7)
	})
})

describe("Issue #28 — Credit Flow: verifyCreditToken edge cases", () => {
	it("rejects a token signed with a different secret", async () => {
		const payload = makePayload()

		// Mint with the test secret
		const token = await mintCreditToken(payload)

		// Temporarily change the secret to simulate wrong signing
		const originalSecret = process.env.JWT_SECRET
		process.env.JWT_SECRET = "wrong-secret-for-testing-min-32-chars!!"

		try {
			await assert.rejects(
				() => verifyCreditToken(token),
				(err: any) => {
					assert.ok(err, "Should reject token signed with different secret")
					return true
				}
			)
		} finally {
			process.env.JWT_SECRET = originalSecret
		}
	})

	it("rejects a malformed token string", async () => {
		await assert.rejects(
			() => verifyCreditToken("not.a.real.token"),
			(err: any) => {
				assert.ok(err, "Should reject malformed token")
				return true
			}
		)
	})

	it("rejects an empty token string", async () => {
		await assert.rejects(
			() => verifyCreditToken(""),
			(err: any) => {
				assert.ok(err, "Should reject empty token")
				return true
			}
		)
	})
})
