import { validateEmail } from "../lib/validate-email"

let passed = 0
let failed = 0

function assert(condition: boolean, label: string) {
	if (condition) {
		console.log(`  ✅ ${label}`)
		passed++
	} else {
		console.error(`  ❌ ${label}`)
		failed++
	}
}

function assertValid(raw: unknown, expectedNormalized: string, label: string) {
	const result = validateEmail(raw)
	assert(result.valid === true, `${label} — valid`)
	assert(result.normalized === expectedNormalized, `${label} — normalized to "${expectedNormalized}", got "${result.normalized}"`)
}

function assertInvalid(raw: unknown, label: string) {
	const result = validateEmail(raw)
	assert(result.valid === false, `${label} — rejected (was valid with normalized="${result.normalized}")`)
}

// ─── Valid emails ───
console.log("\n✅ Valid emails:")
assertValid("user@example.com", "user@example.com", "standard email")
assertValid("User@Example.COM", "user@example.com", "case normalization")
assertValid("  user@example.com  ", "user@example.com", "trims whitespace")
assertValid("user+tag@example.com", "user+tag@example.com", "plus-tagged address")
assertValid("user@sub.domain.com", "user@sub.domain.com", "subdomain")
assertValid("a@b.co", "a@b.co", "minimal valid email")
assertValid("user_name@example.co.uk", "user_name@example.co.uk", "multi-part TLD")

// ─── Invalid emails (Issue #35 attack vectors) ───
console.log("\n❌ Invalid emails (rejection cases):")
assertInvalid("@.", "@. — bare @.")
assertInvalid("test@.com", "test@.com — no domain before dot")
assertInvalid("@example.com", "@example.com — missing local part")
assertInvalid("test@@example.com", "test@@example.com — double @")
assertInvalid("", "empty string")
assertInvalid("   ", "whitespace only")
assertInvalid("plaintext", "plaintext — no @")
assertInvalid("user@", "user@ — no domain")
assertInvalid("@domain", "@domain — no local")
assertInvalid(null, "null value")
assertInvalid(undefined, "undefined value")
assertInvalid(42, "number instead of string")
assertInvalid("user name@example.com", "contains space in local part")
assertInvalid("user@example .com", "contains space in domain")
assertInvalid("user@example", "user@example — no TLD")

// ─── Security edge cases ───
console.log("\n🔒 Security edge cases:")
assertInvalid("user@example.com\x00", "null byte injection")
assertInvalid("user\x00@example.com", "null byte in local part")
assertInvalid("user@example.com\n", "newline injection")
assertInvalid("user@example.com\r\n", "CRLF injection")
assertInvalid("user@example.com\rcc:evil@evil.com", "header injection attempt")

// ─── Summary ───
console.log(`\n${"=".repeat(50)}`)
console.log(`Results: ${passed} passed, ${failed} failed`)
if (failed > 0) {
	console.error("\n💥 Some tests FAILED!")
	process.exit(1)
} else {
	console.log("\n🎉 All tests passed!")
}
