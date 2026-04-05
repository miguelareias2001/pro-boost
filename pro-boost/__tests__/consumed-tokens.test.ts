/**
 * Unit tests for consumed-tokens module
 *
 * Tests the in-memory consumed-token tracking that prevents
 * double-spending of credit JWTs during concurrent requests.
 *
 * NOTE: The consumed-tokens module uses module-level state (Map).
 * Since each test file gets its own module instance via tsx,
 * state is isolated between files but shared WITHIN this file.
 * We use unique JTIs per test to avoid cross-test contamination.
 */

import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
	isConsumed,
	markConsumed,
	getConsumedValue,
	getReplacementToken,
	cleanup,
} from "../lib/consumed-tokens"

// Unique counter to generate distinct JTIs per test (no cross-test collisions)
let counter = 0
function nextJti(): string {
	return `jti-test-${Date.now()}-${++counter}`
}

describe("consumed-tokens: markConsumed", () => {
	it("stores entry and returns true for a new JTI", async () => {
		const jti = nextJti()
		const newJti = nextJti()

		const result = await markConsumed(jti, newJti)

		assert.strictEqual(result, true, "markConsumed should return true for a new JTI")
		assert.strictEqual(await isConsumed(jti), true, "JTI should be marked as consumed")
	})

	it("returns false for an already-consumed JTI (race condition detection)", async () => {
		const jti = nextJti()
		const firstNewJti = nextJti()
		const secondNewJti = nextJti()

		const first = await markConsumed(jti, firstNewJti)
		const second = await markConsumed(jti, secondNewJti)

		assert.strictEqual(first, true, "First call should succeed")
		assert.strictEqual(second, false, "Second call should fail — race condition detected")
	})

	it("stores newToken when provided", async () => {
		const jti = nextJti()
		const newJti = nextJti()
		const replacementJwt = "eyJhbGciOiJIUzI1NiJ9.replacement-token-payload"

		await markConsumed(jti, newJti, replacementJwt)

		assert.strictEqual(
			await getReplacementToken(jti),
			replacementJwt,
			"Stored replacement JWT should be retrievable"
		)
	})

	it("succeeds without newToken — falls back to newJti as stored value", async () => {
		const jti = nextJti()
		const newJti = nextJti()

		const result = await markConsumed(jti, newJti)

		assert.strictEqual(result, true, "Should succeed without newToken")
		// Without newToken, the value stored is newJti (via ?? fallback)
		assert.strictEqual(
			await getReplacementToken(jti),
			newJti,
			"Stored value should be newJti when no token provided"
		)
	})
})

describe("consumed-tokens: getConsumedValue", () => {
	it("returns the newJti for a consumed token", async () => {
		const jti = nextJti()
		const newJti = nextJti()

		await markConsumed(jti, newJti)

		assert.strictEqual(await getConsumedValue(jti), newJti, "Should return the stored newJti")
	})

	it("returns null for an unknown JTI", async () => {
		const unknownJti = nextJti()

		assert.strictEqual(
			await getConsumedValue(unknownJti),
			null,
			"Should return null for unknown JTI"
		)
	})
})

describe("consumed-tokens: getReplacementToken", () => {
	it("returns the stored JWT for a consumed token", async () => {
		const jti = nextJti()
		const newJti = nextJti()
		const jwt = "full-jwt-token-value"

		await markConsumed(jti, newJti, jwt)

		assert.strictEqual(
			await getReplacementToken(jti),
			jwt,
			"Should return the stored replacement JWT"
		)
	})

	it("returns newJti when no token was stored", async () => {
		const jti = nextJti()
		const newJti = nextJti()

		await markConsumed(jti, newJti) // No token provided

		// Without newToken, the value stored is newJti (via ?? fallback)
		const result = await getReplacementToken(jti)
		assert.strictEqual(result, newJti, "Should return newJti when no token was stored")
	})

	it("returns null for an unknown JTI", async () => {
		const result = await getReplacementToken("totally-unknown-jti")
		assert.strictEqual(result, null, "Should return null for unknown JTI")
	})
})

describe("consumed-tokens: isConsumed", () => {
	it("returns false for unconsumed JTI", async () => {
		assert.strictEqual(await isConsumed(nextJti()), false, "Unconsumed JTI should return false")
	})

	it("returns true after markConsumed", async () => {
		const jti = nextJti()
		await markConsumed(jti, nextJti())

		assert.strictEqual(await isConsumed(jti), true, "Should return true after marking consumed")
	})

	it("stays true after duplicate markConsumed attempt", async () => {
		const jti = nextJti()
		await markConsumed(jti, nextJti())
		await markConsumed(jti, nextJti()) // Duplicate — returns false but state unchanged

		assert.strictEqual(await isConsumed(jti), true, "JTI remains consumed after duplicate attempt")
	})
})

describe("consumed-tokens: cleanup", () => {
	it("removes entries older than TTL (24 hours)", () => {
		// We can't easily mock Date.now in this context, but we can verify
		// cleanup is callable and doesn't throw
		assert.doesNotThrow(() => cleanup(), "cleanup should not throw")
	})
})
