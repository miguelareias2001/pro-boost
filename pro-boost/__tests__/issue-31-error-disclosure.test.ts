/**
 * Tests for Issue #31: Information Disclosure in Error Messages
 *
 * Verifies that:
 * 1. handleApiError never exposes raw error.message to clients
 * 2. All error types return safe, generic public messages
 * 3. internalId is present and consistent between log and response
 * 4. credits.ts errors have safe publicMessage fields
 * 5. No sensitive strings (JWT_SECRET, pi_*, packId, API keys) leak in responses
 */

import { describe, it, beforeEach } from "node:test"
import assert from "node:assert/strict"

// Set env BEFORE importing modules that read it
process.env.JWT_SECRET = "test-secret-key-for-issue-31-tests-32!!"

import {
	AppError,
	AuthError,
	PaymentError,
	QuotaError,
	ConfigurationError,
	handleApiError,
} from "../lib/errors"
import {
	mintCreditToken,
	verifyCreditToken,
	useCredit,
	getCreditBalance,
	type CreditPayload,
} from "../lib/credits"

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface ErrorBody {
	error: string
	internalId: string
}

async function getResponseBody(response: Response): Promise<ErrorBody> {
	return (await response.json()) as ErrorBody
}

function getStatus(response: Response): number {
	return response.status
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** Sensitive substrings that must NEVER appear in any client-facing error response */
const SENSITIVE_PATTERNS = [
	"JWT_SECRET",
	"sk_live_",
	"sk_test_",
	"pi_",
	"pack_",
	"replacement token ID",
	"creditsTotal",
	"creditsUsed",
	"/etc/",
	"secret",
	"password",
	"api_key",
	"apikey",
]

/** Assert that a response body contains none of the sensitive patterns */
function assertNoSensitiveLeaks(body: ErrorBody): void {
	const serialized = JSON.stringify(body)
	for (const pattern of SENSITIVE_PATTERNS) {
		assert.ok(
			!serialized.includes(pattern),
			`Response leaks sensitive pattern "${pattern}" in: ${serialized}`,
		)
	}
}

/** Helper: create a standard credit payload for testing */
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

// ===========================================================================
// Group 1: handleApiError — error classification
// ===========================================================================

describe("Issue #31 — handleApiError: error classification", () => {
	it("returns status 500 for generic Error with safe message and internalId", async () => {
		const response = handleApiError(new Error("some internal detail"), "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 500)
		assert.strictEqual(body.error, "An unexpected error occurred. Please try again later.")
		assert.ok(body.internalId, "Response must include internalId")
		assert.match(body.internalId, UUID_REGEX, "internalId must be a valid UUID")
	})

	it("returns custom statusCode and publicMessage for AppError", async () => {
		const error = new AppError(
			"Internal: database connection pool exhausted",
			"Something went wrong. Please try again.",
			503,
		)
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 503)
		assert.strictEqual(body.error, "Something went wrong. Please try again.")
		assert.strictEqual(body.internalId, error.internalId, "internalId must match error object")
	})

	it("returns 401 and safe auth message for AuthError", async () => {
		const error = new AuthError("JWT signature verification failed: token expired at 2025-01-01")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 401)
		assert.strictEqual(body.error, "Invalid or expired credit token. Please recover your credits.")
		// "expired" is intentionally in the safe public message — verify no internal details leak
		assert.ok(!body.error.includes("JWT"), "Public message must not mention JWT")
		assert.ok(!body.error.includes("2025"), "Public message must not contain internal expiry date")
		assert.ok(!body.error.includes("signature"), "Public message must not mention verification internals")
	})

	it("returns 500 and safe payment message for PaymentError", async () => {
		const error = new PaymentError("Stripe charge failed for pi_abc123 with card declined")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 500)
		assert.strictEqual(body.error, "Payment processing error. Please try again later.")
		assert.ok(!body.error.includes("Stripe"), "Public message must not mention Stripe")
		assert.ok(!body.error.includes("pi_"), "Public message must not contain payment IDs")
	})

	it("returns 503 and safe quota message for QuotaError", async () => {
		const error = new QuotaError("Rate limit exceeded for API key sk_live_xyz789")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 503)
		assert.strictEqual(body.error, "API quota exceeded. Please check your billing details or try again later.")
		assert.ok(!body.error.includes("sk_live_"), "Public message must not contain API keys")
	})

	it("returns 500 and safe config message for ConfigurationError", async () => {
		const error = new ConfigurationError("JWT_SECRET environment variable is not set")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 500)
		assert.strictEqual(body.error, "Service configuration error. Please try again later.")
		assert.ok(!body.error.includes("JWT_SECRET"), "Public message must not expose env var names")
	})
})

// ===========================================================================
// Group 2: handleApiError — Stripe error detection
// ===========================================================================

describe("Issue #31 — handleApiError: Stripe error detection", () => {
	it("detects StripeCardError by duck-typing and returns payment message", async () => {
		const stripeError = Object.assign(new Error("Your card was declined."), {
			type: "StripeCardError",
		})
		const response = handleApiError(stripeError, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 500)
		assert.strictEqual(body.error, "Payment processing error. Please try again later.")
		assert.ok(!body.error.includes("card"), "Must not expose card error details")
	})

	it("detects StripeAPIError by duck-typing and returns payment message", async () => {
		const stripeError = Object.assign(new Error("Stripe API connection error"), {
			type: "StripeAPIError",
		})
		const response = handleApiError(stripeError, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 500)
		assert.strictEqual(body.error, "Payment processing error. Please try again later.")
		assert.ok(!body.error.includes("Stripe"), "Must not mention Stripe")
	})
})

// ===========================================================================
// Group 3: handleApiError — JWT error detection
// ===========================================================================

describe("Issue #31 — handleApiError: JWT error detection", () => {
	it("detects ERR_JWT_EXPIRED and returns 401 auth message", async () => {
		const jwtError = Object.assign(new Error("token expired"), {
			code: "ERR_JWT_EXPIRED",
		})
		const response = handleApiError(jwtError, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 401)
		assert.strictEqual(body.error, "Invalid or expired credit token. Please recover your credits.")
	})

	it("detects ERR_JWS_SIGNATURE_VERIFICATION_FAILED and returns 401", async () => {
		const jwtError = Object.assign(new Error("signature mismatch"), {
			code: "ERR_JWS_SIGNATURE_VERIFICATION_FAILED",
		})
		const response = handleApiError(jwtError, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 401)
		assert.strictEqual(body.error, "Invalid or expired credit token. Please recover your credits.")
	})

	it("falls back to 'expired' in message for JWT error detection", async () => {
		const error = new Error("The token has expired and is no longer valid")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 401)
		assert.strictEqual(body.error, "Invalid or expired credit token. Please recover your credits.")
	})
})

// ===========================================================================
// Group 4: handleApiError — Quota error detection
// ===========================================================================

describe("Issue #31 — handleApiError: Quota error detection", () => {
	it("detects 'quota exceeded' in message and returns 503", async () => {
		const error = new Error("User quota exceeded for plan professional")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 503)
		assert.strictEqual(body.error, "API quota exceeded. Please check your billing details or try again later.")
	})

	it("detects 'rate limit exceeded' in message and returns 503", async () => {
		const error = new Error("Rate limit exceeded: too many requests")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 503)
		assert.strictEqual(body.error, "API quota exceeded. Please check your billing details or try again later.")
	})

	it("detects '429' in message and returns 503", async () => {
		const error = new Error("Received HTTP 429 from upstream provider")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 503)
		assert.strictEqual(body.error, "API quota exceeded. Please check your billing details or try again later.")
	})
})

// ===========================================================================
// Group 5: handleApiError — no raw error.message leaks
// ===========================================================================

describe("Issue #31 — handleApiError: no sensitive information leaks", () => {
	it("does not leak JWT_SECRET value in response", async () => {
		const error = new Error("JWT_SECRET=my_super_secret_value is invalid")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assertNoSensitiveLeaks(body)
		assert.ok(!JSON.stringify(body).includes("my_super_secret_value"), "Must not leak secret value")
	})

	it("does not leak Stripe PaymentIntent ID in response", async () => {
		const error = new Error("PaymentIntent pi_1234567890abcdef failed")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assertNoSensitiveLeaks(body)
		assert.ok(!JSON.stringify(body).includes("pi_1234567890abcdef"), "Must not leak PaymentIntent ID")
	})

	it("does not leak API key fragments in response", async () => {
		const error = new Error("API key sk_live_abc123xyz is invalid")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assertNoSensitiveLeaks(body)
		assert.ok(!JSON.stringify(body).includes("sk_live_abc123xyz"), "Must not leak API key")
	})

	it("does not leak internal file paths in response", async () => {
		const error = new Error("ENOENT: no such file /etc/secrets/db-password")
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assertNoSensitiveLeaks(body)
		assert.ok(!JSON.stringify(body).includes("/etc/secrets"), "Must not leak internal paths")
	})
})

// ===========================================================================
// Group 6: internalId correlation
// ===========================================================================

describe("Issue #31 — internalId correlation", () => {
	it("AppError response internalId matches the error object's internalId", async () => {
		const error = new AppError("internal details", "Public message", 400)
		const response = handleApiError(error, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(body.internalId, error.internalId, "internalId must match between response and error object")
	})

	it("generic Error response includes valid UUID internalId", async () => {
		const response = handleApiError(new Error("unknown"), "Test")
		const body = await getResponseBody(response)

		assert.match(body.internalId, UUID_REGEX, "internalId must be a valid UUID v4")
	})

	it("different errors produce different internalIds", async () => {
		const response1 = handleApiError(new Error("error A"), "Test1")
		const response2 = handleApiError(new Error("error B"), "Test2")
		const body1 = await getResponseBody(response1)
		const body2 = await getResponseBody(response2)

		assert.notStrictEqual(body1.internalId, body2.internalId, "Each error must get a unique internalId")
	})
})

// ===========================================================================
// Group 7: credits.ts — safe error throws
// ===========================================================================

describe("Issue #31 — credits.ts: safe error throws", () => {
	it("verifyCreditToken with invalid token produces safe 401 response", async () => {
		try {
			await verifyCreditToken("garbage-token-string")
			assert.fail("Should have thrown")
		} catch (error) {
			const response = handleApiError(error, "Credits verify")
			const body = await getResponseBody(response)

			assert.strictEqual(getStatus(response), 401)
			assert.ok(!JSON.stringify(body).includes("garbage-token-string"), "Must not echo back invalid token")
			assertNoSensitiveLeaks(body)
		}
	})

	it("useCredit with already-consumed token produces safe publicMessage", async () => {
		const token = await mintCreditToken(makePayload({ creditsTotal: 5, creditsUsed: 0 }))

		// First use succeeds
		await useCredit(token)

		// Second use with same token should fail
		try {
			await useCredit(token)
			assert.fail("Should have thrown")
		} catch (error) {
			// Verify the error is an AppError with safe publicMessage
			assert.ok(error instanceof AppError, "Should be an AppError")

			const response = handleApiError(error, "Credits double-spend")
			const body = await getResponseBody(response)
			const serialized = JSON.stringify(body)

			// publicMessage must not contain replacement JTI or packId
			assert.ok(!body.error.includes("pack_"), "publicMessage must not contain packId")
			assert.ok(!serialized.includes("replacement token ID"), "Must not leak replacement token ID")

			// Also ensure no sensitive patterns leak
			assertNoSensitiveLeaks(body)
		}
	})

	it("getCreditBalance with invalid token produces safe 401 response", async () => {
		try {
			await getCreditBalance("not-a-real-jwt")
			assert.fail("Should have thrown")
		} catch (error) {
			const response = handleApiError(error, "Credits balance")
			const body = await getResponseBody(response)

			assert.strictEqual(getStatus(response), 401)
			assert.strictEqual(body.error, "Invalid or expired credit token. Please recover your credits.")
			assertNoSensitiveLeaks(body)
		}
	})

	it("ConfigurationError hides JWT_SECRET env var name", async () => {
		const original = process.env.JWT_SECRET
		delete process.env.JWT_SECRET
		try {
			const error = new ConfigurationError("JWT_SECRET environment variable is not set")
			const response = handleApiError(error, "Test config")
			const body = await getResponseBody(response)

			assert.strictEqual(body.error, "Service configuration error. Please try again later.")
			assert.ok(!body.error.includes("JWT_SECRET"), "Response must not expose env var name")
		} finally {
			process.env.JWT_SECRET = original
		}
	})
})

// ===========================================================================
// Group 8: Response shape consistency
// ===========================================================================

describe("Issue #31 — Response shape consistency", () => {
	it("all AppError subclasses produce { error: string, internalId: string }", async () => {
		const errors: AppError[] = [
			new AppError("internal", "public", 400),
			new AuthError("auth internal"),
			new PaymentError("payment internal"),
			new QuotaError("quota internal"),
			new ConfigurationError("config internal"),
		]

		for (const err of errors) {
			const response = handleApiError(err, "Shape test")
			const body = await getResponseBody(response)

			assert.ok(typeof body.error === "string", `error must be string for ${err.constructor.name}`)
			assert.ok(body.error.length > 0, `error must be non-empty for ${err.constructor.name}`)
			assert.ok(typeof body.internalId === "string", `internalId must be string for ${err.constructor.name}`)
			assert.match(body.internalId, UUID_REGEX, `internalId must be UUID for ${err.constructor.name}`)
		}
	})

	it("handles non-Error throws (string) with valid JSON response", async () => {
		const response = handleApiError("oops — a raw string was thrown", "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 500)
		assert.strictEqual(body.error, "An unexpected error occurred. Please try again later.")
		assert.ok(typeof body.internalId === "string", "Must include internalId even for non-Error throws")
		assert.match(body.internalId, UUID_REGEX, "internalId must be UUID")
	})

	it("handles non-Error throws (null) with valid JSON response", async () => {
		const response = handleApiError(null, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 500)
		assert.strictEqual(body.error, "An unexpected error occurred. Please try again later.")
		assert.ok(typeof body.internalId === "string", "Must include internalId even for null throws")
	})

	it("handles non-Error throws (undefined) with valid JSON response", async () => {
		const response = handleApiError(undefined, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 500)
		assert.strictEqual(body.error, "An unexpected error occurred. Please try again later.")
		assert.ok(typeof body.internalId === "string", "Must include internalId for undefined throws")
	})

	it("handles non-Error throws (number) with valid JSON response", async () => {
		const response = handleApiError(42, "Test")
		const body = await getResponseBody(response)

		assert.strictEqual(getStatus(response), 500)
		assert.strictEqual(body.error, "An unexpected error occurred. Please try again later.")
		assert.ok(typeof body.internalId === "string", "Must include internalId for number throws")
	})
})
