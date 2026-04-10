/**
 * Concurrent load test for Issue #25 — Credit Double-Spend via Token Replay
 *
 * Checklist item #4: "Load test with 10+ concurrent requests to the same credit token."
 *
 * Fires 15 concurrent useCredit() calls against a single credit token
 * with 15 total credits. Verifies that EXACTLY 1 call succeeds and
 * the remaining 14 are rejected — only 1 credit should be consumed.
 *
 * This simulates the worst-case replay attack: an attacker captures a
 * valid credit JWT and fires it at the server from multiple connections
 * simultaneously, hoping that at least one duplicate slips through.
 *
 * The defense-in-depth layers that protect against this:
 * 1. Consumed-token tracking (in-memory → KV) — isConsumed / markConsumed
 * 2. Stripe metadata cross-check — authoritative server-side counter
 * 3. JWT jti uniqueness — each token has a unique ID for dedup
 *
 * Pattern adapted from race-condition-double-mint.test.ts
 */

import { describe, it, beforeEach, afterEach } from "node:test"
import assert from "node:assert/strict"

// Set env BEFORE importing the module that reads it
process.env.JWT_SECRET = "test-secret-key-for-concurrent-load"

import {
	mintCreditToken,
	verifyCreditToken,
	useCredit,
	type CreditPayload,
} from "../lib/credits"

function makePayload(overrides: Partial<CreditPayload> = {}): CreditPayload {
	return {
		purchaseId: `pi_load_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
		email: "load-test@example.com",
		packId: "trial",
		creditsTotal: 15,
		creditsUsed: 0,
		...overrides,
	}
}

// Suppress noisy console output during load tests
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

describe("Concurrent load test — 15 simultaneous requests against one token", () => {
	beforeEach(() => {
		suppressConsole()
	})
	afterEach(() => {
		restoreConsole()
	})

	it("15 concurrent useCredit() calls → exactly 1 succeeds, 14 rejected", async () => {
		const CONCURRENT_REQUESTS = 15
		const payload = makePayload({ creditsTotal: CONCURRENT_REQUESTS, creditsUsed: 0 })
		const token = await mintCreditToken(payload)

		// Fire all requests simultaneously — each uses the SAME token
		const outcomes = await Promise.allSettled(
			Array.from({ length: CONCURRENT_REQUESTS }, () => useCredit(token))
		)

		const successes = outcomes.filter(
			(r) => r.status === "fulfilled"
		)
		const failures = outcomes.filter(
			(r) => r.status === "rejected"
		)

		assert.strictEqual(
			successes.length,
			1,
			`Exactly 1 request should succeed, got ${successes.length}`
		)
		assert.strictEqual(
			failures.length,
			CONCURRENT_REQUESTS - 1,
			`Exactly ${CONCURRENT_REQUESTS - 1} requests should fail, got ${failures.length}`
		)

		// Verify the winning result has correct credit accounting
		const winningResult = (successes[0] as PromiseFulfilledResult<any>).value
		assert.strictEqual(
			winningResult.creditsRemaining,
			CONCURRENT_REQUESTS - 1,
			`After consuming 1 of ${CONCURRENT_REQUESTS} credits, remaining should be ${CONCURRENT_REQUESTS - 1}`
		)
		assert.strictEqual(
			winningResult.resolvedCreditsUsed,
			0,
			"resolvedCreditsUsed should be the original 0 (no Stripe in test env)"
		)

		// Verify the new token has creditsUsed = 1
		const newPayload = await verifyCreditToken(winningResult.newToken)
		assert.strictEqual(newPayload.creditsUsed, 1, "New token should show exactly 1 credit used")

		// Verify all rejections mention consumption / already consumed
		for (const failure of failures) {
			const err = (failure as PromiseRejectedResult).reason
			assert.ok(
				err.message.includes("already been consumed") ||
				err.message.includes("consumed by another request"),
				`Rejection should mention consumption, got: ${err.message}`
			)
		}
	})

	it("10 concurrent requests against a token with only 1 credit remaining → exactly 1 succeeds", async () => {
		const CONCURRENT_REQUESTS = 10
		// Token already has 14 of 15 credits used — only 1 remaining
		const payload = makePayload({ creditsTotal: 15, creditsUsed: 14 })
		const token = await mintCreditToken(payload)

		const outcomes = await Promise.allSettled(
			Array.from({ length: CONCURRENT_REQUESTS }, () => useCredit(token))
		)

		const successes = outcomes.filter((r) => r.status === "fulfilled")
		const failures = outcomes.filter((r) => r.status === "rejected")

		assert.strictEqual(successes.length, 1, "Only 1 of 10 concurrent requests should succeed")
		assert.strictEqual(failures.length, 9, "9 of 10 concurrent requests should fail")

		// The winner should have 0 remaining (was the last credit)
		const winningResult = (successes[0] as PromiseFulfilledResult<any>).value
		assert.strictEqual(winningResult.creditsRemaining, 0, "No credits should remain after last use")
	})

	it("second wave after initial concurrent use — only 1 succeeds per wave", async () => {
		// Wave 1: 12 concurrent requests against fresh token (15 credits, 0 used)
		const payload1 = makePayload({ creditsTotal: 15, creditsUsed: 0 })
		const token1 = await mintCreditToken(payload1)

		const wave1 = await Promise.allSettled(
			Array.from({ length: 12 }, () => useCredit(token1))
		)

		const wave1Successes = wave1.filter((r) => r.status === "fulfilled")
		assert.strictEqual(wave1Successes.length, 1, "Wave 1: exactly 1 should succeed")

		// Extract the winning token from wave 1
		const wave1Winner = (wave1Successes[0] as PromiseFulfilledResult<any>).value
		assert.strictEqual(wave1Winner.creditsRemaining, 14)

		// Wave 2: 8 concurrent requests against the winning token (14 remaining)
		const wave2 = await Promise.allSettled(
			Array.from({ length: 8 }, () => useCredit(wave1Winner.newToken))
		)

		const wave2Successes = wave2.filter((r) => r.status === "fulfilled")
		assert.strictEqual(wave2Successes.length, 1, "Wave 2: exactly 1 should succeed")

		const wave2Winner = (wave2Successes[0] as PromiseFulfilledResult<any>).value
		assert.strictEqual(wave2Winner.creditsRemaining, 13, "14 - 1 = 13 remaining after wave 2")
	})

	it("20 concurrent requests against a token — stress test beyond 10+ threshold", async () => {
		const CONCURRENT_REQUESTS = 20
		const payload = makePayload({ creditsTotal: CONCURRENT_REQUESTS, creditsUsed: 0 })
		const token = await mintCreditToken(payload)

		const outcomes = await Promise.allSettled(
			Array.from({ length: CONCURRENT_REQUESTS }, () => useCredit(token))
		)

		const successes = outcomes.filter((r) => r.status === "fulfilled")
		const failures = outcomes.filter((r) => r.status === "rejected")

		assert.strictEqual(
			successes.length,
			1,
			`Stress test: exactly 1 of ${CONCURRENT_REQUESTS} should succeed`
		)
		assert.strictEqual(
			failures.length,
			CONCURRENT_REQUESTS - 1,
			`Stress test: ${CONCURRENT_REQUESTS - 1} should fail`
		)
	})
})
