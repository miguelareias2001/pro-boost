import { describe, it, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { acquireMintLock, releaseMintLock } from "../lib/claim-lock"

// ---------------------------------------------------------------------------
// Simulated Stripe metadata store — shared state between concurrent requests
// ---------------------------------------------------------------------------
const stripeMetadataStore = new Map<string, Record<string, string>>()

/** Tracks how many times the mint function was called */
let mintCount = 0
async function mockMintCreditToken(_params: Record<string, unknown>) {
	mintCount++
	return `wh_token_${mintCount}_${Date.now()}`
}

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

/**
 * Simulate webhook handler logic — mirrors webhook route exactly.
 * Prevents double-minting via: fast path → Redis lock → Stripe CAS.
 * Stores credit_token in Stripe metadata after minting.
 */
async function simulateWebhook(
	paymentIntentId: string
): Promise<{ success: boolean; token?: string; error?: string; status: string }> {
	const paymentIntent = await mockStripe.retrieve(paymentIntentId)

	// Phase 1: Fast path — already finalized?
	if (paymentIntent.metadata.token_minted === "true") {
		return { success: false, error: "already claimed", status: "already_claimed" }
	}

	// Phase 2: Redis lock
	if (!(await acquireMintLock(paymentIntentId))) {
		return { success: false, error: "lock contention", status: "lock_contention" }
	}

	try {
		// Phase 3: Stripe CAS
		const claimId = crypto.randomUUID()
		await mockStripe.update(paymentIntentId, {
			metadata: { token_minted: `claiming:${claimId}` },
		})

		const claimed = await mockStripe.retrieve(paymentIntentId)

		if (claimed.metadata.token_minted !== `claiming:${claimId}`) {
			return { success: false, error: "CAS lost", status: "already_claimed" }
		}

		// Mint credit token (only the race winner reaches here)
		const token = await mockMintCreditToken({ purchaseId: paymentIntentId })

		// Finalize — mark as minted and store token
		await mockStripe.update(paymentIntentId, {
			metadata: { token_minted: "true", credit_token: token },
		})

		return { success: true, token, status: "credit_token_minted" }
	} finally {
		await releaseMintLock(paymentIntentId)
	}
}

describe("Stripe Webhook — credit activation", () => {
	beforeEach(() => {
		stripeMetadataStore.clear()
		mintCount = 0
	})

	it("single webhook mints credit token successfully", async () => {
		const piId = "pi_wh_single"
		stripeMetadataStore.set(piId, { type: "credit_pack" })

		const result = await simulateWebhook(piId)

		assert.equal(result.success, true, "webhook should succeed")
		assert.ok(result.token, "token should be returned")
		assert.equal(result.status, "credit_token_minted", "status should be credit_token_minted")
		assert.equal(mintCount, 1, "mint should be called exactly once")

		const finalState = await mockStripe.retrieve(piId)
		assert.equal(finalState.metadata.token_minted, "true", "metadata should be finalized to 'true'")
		assert.ok(finalState.metadata.credit_token, "credit_token should be stored in metadata")
	})

	it("duplicate webhook — second call is idempotent", async () => {
		const piId = "pi_wh_duplicate"
		stripeMetadataStore.set(piId, { type: "credit_pack" })

		const first = await simulateWebhook(piId)
		const second = await simulateWebhook(piId)

		assert.equal(first.success, true, "first webhook should succeed")
		assert.equal(second.success, false, "second webhook should fail")
		assert.equal(second.error, "already claimed", "error should be 'already claimed'")
		assert.equal(second.status, "already_claimed", "status should be already_claimed")
		assert.equal(mintCount, 1, "mint should only be called once")
	})

	it("webhook ignores already-confirmed payment (confirm beat webhook)", async () => {
		const piId = "pi_wh_preconfirmed"
		stripeMetadataStore.set(piId, {
			type: "credit_pack",
			token_minted: "true",
			credit_token: "pre-existing-token",
		})

		const result = await simulateWebhook(piId)

		assert.equal(result.success, false, "should be rejected as already claimed")
		assert.equal(result.error, "already claimed", "error should be 'already claimed'")
		assert.equal(mintCount, 0, "mint should NOT be called")
	})

	it("concurrent webhook + confirm — only ONE token minted", async () => {
		const piId = "pi_wh_concurrent_double"
		stripeMetadataStore.set(piId, { type: "credit_pack" })

		const [result1, result2] = await Promise.all([
			simulateWebhook(piId),
			simulateWebhook(piId),
		])

		const outcomes = [result1, result2]
		const successes = outcomes.filter((r) => r.success)
		const failures = outcomes.filter((r) => !r.success)

		assert.equal(successes.length, 1, "exactly ONE webhook should succeed")
		assert.equal(failures.length, 1, "exactly ONE webhook should fail")
		assert.equal(mintCount, 1, "mint should be called exactly once despite two concurrent callers")
	})

	it("concurrent triple webhook — only ONE token minted", async () => {
		const piId = "pi_wh_concurrent_triple"
		stripeMetadataStore.set(piId, { type: "credit_pack" })

		const results = await Promise.all([
			simulateWebhook(piId),
			simulateWebhook(piId),
			simulateWebhook(piId),
		])

		const successes = results.filter((r) => r.success)
		const failures = results.filter((r) => !r.success)

		assert.equal(successes.length, 1, "exactly ONE of three webhooks should succeed")
		assert.equal(failures.length, 2, "exactly TWO of three webhooks should fail")
		assert.equal(mintCount, 1, "mint should be called exactly once despite three concurrent callers")
	})

	it("crash recovery — stale claiming state allows re-claim", async () => {
		const piId = "pi_wh_crash_recovery"
		// Simulate a crash: metadata was set to "claiming:xxx" but never finalized
		stripeMetadataStore.set(piId, { token_minted: "claiming:stale-claim-id-456" })

		const result = await simulateWebhook(piId)

		assert.equal(result.success, true, "should recover from stale 'claiming' state")
		assert.ok(result.token, "token should be returned")
		assert.equal(mintCount, 1, "mint should be called exactly once")

		const finalState = await mockStripe.retrieve(piId)
		assert.equal(finalState.metadata.token_minted, "true", "metadata should be finalized to 'true'")
		assert.ok(finalState.metadata.credit_token, "credit_token should be stored after recovery")
	})

	it("credit_token stored in Stripe metadata after minting", async () => {
		const piId = "pi_wh_metadata_token"
		stripeMetadataStore.set(piId, { type: "credit_pack" })

		await simulateWebhook(piId)

		const finalState = await mockStripe.retrieve(piId)
		assert.ok(finalState.metadata.credit_token, "credit_token should exist in metadata")
		assert.ok(
			finalState.metadata.credit_token!.startsWith("wh_token_"),
			"credit_token should start with 'wh_token_'"
		)
	})

	it("multiple sequential webhooks for different payments — each mints independently", async () => {
		const piId1 = "pi_wh_payment_alpha"
		const piId2 = "pi_wh_payment_beta"
		stripeMetadataStore.set(piId1, { type: "credit_pack" })
		stripeMetadataStore.set(piId2, { type: "credit_pack" })

		const result1 = await simulateWebhook(piId1)
		const result2 = await simulateWebhook(piId2)

		assert.equal(result1.success, true, "first payment should succeed")
		assert.equal(result2.success, true, "second payment should succeed")
		assert.equal(mintCount, 2, "mint should be called exactly twice — once per payment")

		const state1 = await mockStripe.retrieve(piId1)
		const state2 = await mockStripe.retrieve(piId2)
		assert.equal(state1.metadata.token_minted, "true", "first payment should be finalized")
		assert.equal(state2.metadata.token_minted, "true", "second payment should be finalized")
		assert.ok(state1.metadata.credit_token, "first payment should have credit_token")
		assert.ok(state2.metadata.credit_token, "second payment should have credit_token")
	})
})
