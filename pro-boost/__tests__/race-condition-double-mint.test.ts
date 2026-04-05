import { describe, it, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { acquireMintLock, releaseMintLock } from "../lib/claim-lock"

// ---------------------------------------------------------------------------
// Simulated Stripe metadata store — shared state between concurrent requests
// ---------------------------------------------------------------------------
const stripeMetadataStore = new Map<string, Record<string, string>>()

/** Simulated Stripe API — mimics real Stripe: serialized writes, last-writer-wins */
const mockStripe = {
	async retrieve(id: string) {
		return { id, metadata: { ...stripeMetadataStore.get(id) } }
	},
	async update(id: string, params: { metadata: Record<string, string> }) {
		const existing = stripeMetadataStore.get(id) || {}
		stripeMetadataStore.set(id, { ...existing, ...params.metadata })
	},
}

/** Tracks how many times the mint function was called */
let mintCount = 0
async function mockMintCreditToken(_params: Record<string, unknown>) {
	mintCount++
	return `token_${mintCount}_${Date.now()}`
}

/**
 * The confirm logic — mirrors confirm/route.ts but uses mocks.
 * Prevents double-minting via: Stripe metadata check → in-memory lock → CAS write.
 */
async function simulateConfirm(
	paymentIntentId: string
): Promise<{ success: boolean; token?: string; error?: string }> {
	const paymentIntent = await mockStripe.retrieve(paymentIntentId)

	// Fast path — already finalized?
	if (paymentIntent.metadata.token_minted === "true") {
		return { success: false, error: "already claimed" }
	}

	// In-memory lock — catches same-instance races
	if (!(await acquireMintLock(paymentIntentId))) {
		return { success: false, error: "lock contention" }
	}

	try {
		// Atomic claim via CAS — write claimId, verify we won
		const claimId = crypto.randomUUID()
		await mockStripe.update(paymentIntentId, {
			metadata: { token_minted: `claiming:${claimId}` },
		})

		const claimed = await mockStripe.retrieve(paymentIntentId)

		if (claimed.metadata.token_minted !== `claiming:${claimId}`) {
			return { success: false, error: "CAS lost" }
		}

		// Mint the credit token (only the race winner reaches here)
		const token = await mockMintCreditToken({ purchaseId: paymentIntentId })

		// Finalize — mark as minted
		await mockStripe.update(paymentIntentId, {
			metadata: { token_minted: "true" },
		})

		return { success: true, token }
	} finally {
		await releaseMintLock(paymentIntentId)
	}
}

describe("Race condition — double-mint prevention (simulated Stripe)", () => {
	beforeEach(() => {
		stripeMetadataStore.clear()
		mintCount = 0
	})

	it("single request mints successfully", async () => {
		const piId = "pi_single"
		stripeMetadataStore.set(piId, {})

		const result = await simulateConfirm(piId)

		assert.equal(result.success, true, "single request should succeed")
		assert.ok(result.token, "token should be returned")
		assert.equal(mintCount, 1, "mint should be called exactly once")
	})

	it("sequential double request — second is blocked as already claimed", async () => {
		const piId = "pi_sequential"
		stripeMetadataStore.set(piId, {})

		const first = await simulateConfirm(piId)
		const second = await simulateConfirm(piId)

		assert.equal(first.success, true, "first request should succeed")
		assert.equal(second.success, false, "second request should fail")
		assert.equal(second.error, "already claimed", "error should be 'already claimed'")
		assert.equal(mintCount, 1, "mint should only be called once")
	})

	it("concurrent double request — only ONE mints (THE critical race test)", async () => {
		const piId = "pi_concurrent_double"
		stripeMetadataStore.set(piId, {})

		// Two callers race simultaneously
		const [result1, result2] = await Promise.all([
			simulateConfirm(piId),
			simulateConfirm(piId),
		])

		const outcomes = [result1, result2]
		const successes = outcomes.filter((r) => r.success)
		const failures = outcomes.filter((r) => !r.success)

		assert.equal(successes.length, 1, "exactly ONE request should succeed")
		assert.equal(failures.length, 1, "exactly ONE request should fail")
		assert.equal(mintCount, 1, "mint should be called exactly once despite two concurrent callers")
	})

	it("concurrent triple request — only ONE mints", async () => {
		const piId = "pi_concurrent_triple"
		stripeMetadataStore.set(piId, {})

		// Three callers race simultaneously
		const results = await Promise.all([
			simulateConfirm(piId),
			simulateConfirm(piId),
			simulateConfirm(piId),
		])

		const successes = results.filter((r) => r.success)
		const failures = results.filter((r) => !r.success)

		assert.equal(successes.length, 1, "exactly ONE of three requests should succeed")
		assert.equal(failures.length, 2, "exactly TWO of three requests should fail")
		assert.equal(mintCount, 1, "mint should be called exactly once despite three concurrent callers")
	})

	it("crash after 'claiming' state allows recovery", async () => {
		const piId = "pi_crash_recovery"
		// Simulate a crash: metadata was set to "claiming:xxx" but never finalized
		stripeMetadataStore.set(piId, { token_minted: "claiming:stale-claim-id-123" })

		// A subsequent confirm should succeed because the claim-lock treats
		// "claiming:*" as "not yet finalized" and overwrites it
		const result = await simulateConfirm(piId)

		assert.equal(result.success, true, "should recover from stale 'claiming' state")
		assert.ok(result.token, "token should be returned")
		assert.equal(mintCount, 1, "mint should be called exactly once")

		// Verify final state is "true"
		const finalState = await mockStripe.retrieve(piId)
		assert.equal(finalState.metadata.token_minted, "true", "metadata should be finalized to 'true'")
	})
})
