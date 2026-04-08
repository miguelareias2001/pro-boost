/**
 * Email validation utility for payment flows.
 * RFC 5322-practical regex — rejects null bytes, control chars, whitespace-injected strings.
 */

// Rejects: null bytes, control characters, leading/trailing whitespace, multiple @ signs,
// missing domain, missing TLD. Accepts standard plus-tagged and subdomain addresses.
const EMAIL_REGEX = /^[^\s@\x00-\x1F]+@[^\s@\x00-\x1F]+\.[^\s@\x00-\x1F]+$/

export interface EmailValidationResult {
	valid: boolean
	normalized: string
	error?: string
}

export function validateEmail(raw: unknown): EmailValidationResult {
	// Must be a string
	if (typeof raw !== "string") {
		return { valid: false, normalized: "", error: "Email must be a string." }
	}

	// Reject control characters before any processing (header injection defense)
	if (/[\x00-\x1F]/.test(raw)) {
		return { valid: false, normalized: "", error: "Email contains invalid characters." }
	}

	const trimmed = raw.trim()

	if (trimmed.length === 0) {
		return { valid: false, normalized: "", error: "Email address is required." }
	}

	// Reject overly long emails (RFC 5321 max: 320 chars)
	if (trimmed.length > 320) {
		return { valid: false, normalized: "", error: "Email address is too long." }
	}

	const normalized = trimmed.toLowerCase()

	if (!EMAIL_REGEX.test(normalized)) {
		return { valid: false, normalized, error: "Please provide a valid email address." }
	}

	return { valid: true, normalized }
}
