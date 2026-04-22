/**
 * Tests for CreditTokenPayloadSchema — JWT credit token payload validation
 *
 * Issue #40, Phase 3: Zod schema validation replaces unsafe `as` type casts
 * in verifyCreditToken(). These tests ensure the schema rejects every class
 * of invalid payload while accepting well-formed ones.
 *
 * IMPORTANT: JWT_SECRET must be set before importing credits module.
 */

import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { SignJWT } from "jose"

// Set env BEFORE importing the module that reads it
process.env.JWT_SECRET = "test-secret-for-jwt-validation-min-32-chars-long!!"

import { mintCreditToken, verifyCreditToken, CreditTokenPayloadSchema } from "../lib/credits"
import { AuthError } from "../lib/errors"
import { CREDIT_PACKS } from "../lib/pricing"

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** All valid pack IDs — used to confirm enum coverage */
const VALID_PACK_IDS = Object.keys(CREDIT_PACKS) as string[]

/** Minimal valid payload accepted by CreditTokenPayloadSchema */
const VALID_PAYLOAD = {
	email: "test@example.com",
	packId: "starter" as const,
	creditsTotal: 5,
	creditsUsed: 0,
}

// ---------------------------------------------------------------------------
// Group 1: Valid payloads
// ---------------------------------------------------------------------------

describe("CreditTokenPayloadSchema — valid payloads", () => {
	it("accepts a complete, well-formed payload", () => {
		const result = CreditTokenPayloadSchema.parse(VALID_PAYLOAD)

		assert.deepStrictEqual(result, VALID_PAYLOAD)
	})

	it("accepts every valid packId from CREDIT_PACKS", () => {
		for (const packId of VALID_PACK_IDS) {
			const payload = { ...VALID_PAYLOAD, packId }
			assert.doesNotThrow(() => CreditTokenPayloadSchema.parse(payload))
		}
	})
})

// ---------------------------------------------------------------------------
// Group 2: Invalid payloads — ZodError cases
// ---------------------------------------------------------------------------

describe("CreditTokenPayloadSchema — invalid payloads", () => {
	it("rejects a payload missing the email field", () => {
		const { email: _, ...missing } = VALID_PAYLOAD

		assert.throws(
			() => CreditTokenPayloadSchema.parse(missing),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects an empty string email", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, email: "" }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects a non-string email (number)", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, email: 123 as any }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects an invalid packId not in CREDIT_PACKS", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, packId: "super_premium" }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects a negative creditsTotal", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, creditsTotal: -1 }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects zero creditsTotal", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, creditsTotal: 0 }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects a non-integer creditsTotal", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, creditsTotal: 5.5 }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects a negative creditsUsed", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, creditsUsed: -1 }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects a non-integer creditsUsed", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, creditsUsed: 1.5 }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects creditsUsed exceeding creditsTotal (refinement)", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, creditsTotal: 5, creditsUsed: 10 }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects string-typed numbers for creditsTotal and creditsUsed", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({
				...VALID_PAYLOAD,
				creditsTotal: "10" as any,
				creditsUsed: "0" as any,
			}),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects NaN values for creditsTotal", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, creditsTotal: NaN }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects null values for email", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, email: null as any }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})

	it("rejects undefined values for email (treated as missing)", () => {
		assert.throws(
			() => CreditTokenPayloadSchema.parse({ ...VALID_PAYLOAD, email: undefined }),
			(err: unknown) => {
				assertZodError(err)
				return true
			},
		)
	})
})

// ---------------------------------------------------------------------------
// Group 3: verifyCreditToken — end-to-end with validation
// ---------------------------------------------------------------------------

describe("verifyCreditToken — end-to-end with validation", () => {
	it("verifies a token with a valid payload", async () => {
		const purchaseId = `pi_test_${Date.now()}_valid`
		const token = await mintCreditToken({
			purchaseId,
			email: "e2e@example.com",
			packId: "starter",
			creditsTotal: 5,
			creditsUsed: 0,
		})

		const decoded = await verifyCreditToken(token)

		assert.strictEqual(decoded.purchaseId, purchaseId)
		assert.strictEqual(decoded.email, "e2e@example.com")
		assert.strictEqual(decoded.packId, "starter")
		assert.strictEqual(decoded.creditsTotal, 5)
		assert.strictEqual(decoded.creditsUsed, 0)
		assert.ok(decoded.jti, "Decoded token should have a JTI")
	})

	it("rejects a manually crafted token with invalid payload as AuthError", async () => {
		// Build a JWT directly with jose, bypassing mintCreditToken's validation,
		// to simulate a tampered or legacy token with invalid claims.
		const secret = new TextEncoder().encode(process.env.JWT_SECRET!)

		const tamperedToken = await new SignJWT({
			email: "",
			packId: "invalid_pack",
			creditsTotal: -1,
			creditsUsed: 99,
		})
			.setProtectedHeader({ alg: "HS256" })
			.setSubject("pi_tampered_" + Date.now())
			.setJti(crypto.randomUUID())
			.setIssuedAt()
			.setExpirationTime("1h")
			.sign(secret)

		await assert.rejects(
			() => verifyCreditToken(tamperedToken),
			(err: unknown) => {
				assert.ok(err instanceof AuthError, `Expected AuthError, got ${(err as Error).constructor.name}`)
				assert.ok(
					err.message.includes("validation failed"),
					`Expected "validation failed" in message, got: ${err.message}`,
				)
				return true
			},
		)
	})
})

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Assert that a thrown value is a ZodError with at least one issue. */
function assertZodError(err: unknown): void {
	assert.ok(
		err instanceof Error && err.name === "ZodError",
		`Expected ZodError, got: ${(err as Error)?.constructor?.name ?? typeof err}`,
	)

	const zodErr = err as unknown as { issues: unknown[] }
	assert.ok(
		Array.isArray(zodErr.issues) && zodErr.issues.length > 0,
		"ZodError should contain at least one issue",
	)
}
