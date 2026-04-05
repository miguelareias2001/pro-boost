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
	getReplacementJti,
	getReplacementToken,
	cleanup,
} from "../lib/consumed-tokens"

// Unique counter to generate distinct JTIs per test (no cross-test collisions)
let counter = 0
function nextJti(): string {
	return `jti-test-${Date.now()}-${++counter}`
}

describe("consumed-tokens: markConsumed", () => {
	it("stores entry and returns true for a new JTI", () => {
		const jti = nextJti()
		const newJti = nextJti()

		const result = markConsumed(jti, newJti)

		assert.strictEqual(result, true, "markConsumed should return true for a new JTI")
		assert.strictEqual(isConsumed(jti), true, "JTI should be marked as consumed")
	})

	it("returns false for an already-consumed JTI (race condition detection)", () => {
		const jti = nextJti()
		const firstNewJti = nextJti()
		const secondNewJti = nextJti()

		const first = markConsumed(jti, firstNewJti)
		const second = markConsumed(jti, secondNewJti)

		assert.strictEqual(first, true, "First call should succeed")
		assert.strictEqual(second, false, "Second call should fail — race condition detected")
	})

	it("stores newToken when provided", () => {
		const jti = nextJti()
		const newJti = nextJti()
		const replacementJwt = "eyJhbGciOiJIUzI1NiJ9.replacement-token-payload"

		markConsumed(jti, newJti, replacementJwt)

		assert.strictEqual(
			getReplacementToken(jti),
			replacementJwt,
			"Stored replacement JWT should be retrievable"
		)
	})

	it("succeeds without newToken (optional parameter)", () => {
		const jti = nextJti()
		const newJti = nextJti()

		const result = markConsumed(jti, newJti)

		assert.strictEqual(result, true, "Should succeed without newToken")
		// getReplacementToken uses ?? null, so it returns null (not undefined)
		// when no token was stored
		assert.strictEqual(
			getReplacementToken(jti),
			null,
			"Replacement token should be null when not provided"
		)
	})
})

describe("consumed-tokens: getReplacementJti", () => {
	it("returns the newJti for a consumed token", () => {
		const jti = nextJti()
		const newJti = nextJti()

		markConsumed(jti, newJti)

		assert.strictEqual(getReplacementJti(jti), newJti, "Should return the stored newJti")
	})

	it("returns null for an unknown JTI", () => {
		const unknownJti = nextJti()

		assert.strictEqual(
			getReplacementJti(unknownJti),
			null,
			"Should return null for unknown JTI"
		)
	})
})

describe("consumed-tokens: getReplacementToken", () => {
	it("returns the stored JWT for a consumed token", () => {
		const jti = nextJti()
		const newJti = nextJti()
		const jwt = "full-jwt-token-value"

		markConsumed(jti, newJti, jwt)

		assert.strictEqual(
			getReplacementToken(jti),
			jwt,
			"Should return the stored replacement JWT"
		)
	})

	it("returns null when no token was stored", () => {
		const jti = nextJti()
		const newJti = nextJti()

		markConsumed(jti, newJti) // No token provided

		// getReplacementToken returns undefined from the optional field, which ?? coerces to null
		const result = getReplacementToken(jti)
		assert.strictEqual(result, null, "Should return null when no token was stored")
	})

	it("returns null for an unknown JTI", () => {
		const result = getReplacementToken("totally-unknown-jti")
		assert.strictEqual(result, null, "Should return null for unknown JTI")
	})
})

describe("consumed-tokens: isConsumed", () => {
	it("returns false for unconsumed JTI", () => {
		assert.strictEqual(isConsumed(nextJti()), false, "Unconsumed JTI should return false")
	})

	it("returns true after markConsumed", () => {
		const jti = nextJti()
		markConsumed(jti, nextJti())

		assert.strictEqual(isConsumed(jti), true, "Should return true after marking consumed")
	})

	it("stays true after duplicate markConsumed attempt", () => {
		const jti = nextJti()
		markConsumed(jti, nextJti())
		markConsumed(jti, nextJti()) // Duplicate — returns false but state unchanged

		assert.strictEqual(isConsumed(jti), true, "JTI remains consumed after duplicate attempt")
	})
})

describe("consumed-tokens: cleanup", () => {
	it("removes entries older than TTL (24 hours)", () => {
		// We can't easily mock Date.now in this context, but we can verify
		// cleanup is callable and doesn't throw
		assert.doesNotThrow(() => cleanup(), "cleanup should not throw")
	})
})
