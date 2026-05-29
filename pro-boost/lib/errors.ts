import { NextResponse } from "next/server"

import { logError } from "./logger"

/**
 * Centralized error handling for API routes.
 *
 * Rules:
 * 1. Internal details (Stripe IDs, JWT_SECRET, pack IDs, JTI values)
 *    are NEVER sent to the client.
 * 2. Every error gets a unique internalId for server-side log correlation.
 * 3. Clients receive a generic, user-friendly message + internalId for support.
 */

// ---------------------------------------------------------------------------
// Error classes
// ---------------------------------------------------------------------------

export class AppError extends Error {
	public readonly statusCode: number
	public readonly publicMessage: string
	public readonly internalId: string

	constructor(
		message: string,
		publicMessage: string,
		statusCode: number = 500,
	) {
		super(message)
		this.name = "AppError"
		this.publicMessage = publicMessage
		this.statusCode = statusCode
		this.internalId = crypto.randomUUID()
	}
}

export class AuthError extends AppError {
	constructor(message: string) {
		super(
			message,
			"Invalid or expired credit token. Please recover your credits.",
			401,
		)
		this.name = "AuthError"
	}
}

export class PaymentError extends AppError {
	constructor(message: string) {
		super(
			message,
			"Payment processing error. Please try again later.",
			500,
		)
		this.name = "PaymentError"
	}
}

export class QuotaError extends AppError {
	constructor(message: string) {
		super(
			message,
			"API quota exceeded. Please check your billing details or try again later.",
			503,
		)
		this.name = "QuotaError"
	}
}

export class ConfigurationError extends AppError {
	constructor(message: string) {
		super(
			message,
			"Service configuration error. Please try again later.",
			500,
		)
		this.name = "ConfigurationError"
	}
}

export class EvaluationError extends AppError {
	constructor(message: string) {
		super(
			message,
			"Resume evaluation failed. Please try again.",
			500,
		)
		this.name = "EvaluationError"
	}
}

// ---------------------------------------------------------------------------
// Error-type detection helpers
// ---------------------------------------------------------------------------

/** Detect Stripe SDK errors by duck-typing (type starts with "Stripe" or constructor name matches) */
function isStripeError(error: unknown): boolean {
	if (typeof error !== "object" || error === null) return false
	const e = error as Record<string, unknown>
	// Primary: Stripe SDK errors have a type starting with "Stripe"
	if (typeof e.type === "string" && (e.type as string).startsWith("Stripe")) return true
	// Secondary: Check constructor name for StripeError
	if (e.constructor?.name === "StripeError" || e.constructor?.name === "StripeAPIError") return true
	return false
}

/** Detect JWT/auth errors from the jose library via error codes */
function isJwtError(error: unknown): boolean {
	if (typeof error !== "object" || error === null) return false
	const e = error as Record<string, unknown>
	if (typeof e.code === "string") {
		const code = e.code as string
		return code.startsWith("ERR_JWT") || code.startsWith("ERR_JWS") || code.startsWith("ERR_JWE")
	}
	// Fallback: check message for "expired" only (very specific, low false-positive risk)
	if (error instanceof Error) {
		return error.message.includes("expired")
	}
	return false
}

/** Detect API quota / rate-limit errors */
function isQuotaError(message: string): boolean {
	const lower = message.toLowerCase()
	console.error("[ERROR-DEBUG] Checking isQuotaError for message:", message)
	const result = lower.includes("quota") || lower.includes("rate limit") || lower.includes("429")
	console.error("[ERROR-DEBUG] isQuotaError result:", result)
	return result
}

// ---------------------------------------------------------------------------
// Main handler — use this in every API route catch block
// ---------------------------------------------------------------------------

export function handleApiError(
	error: unknown,
	context: string,
): NextResponse {
	// For AppError, reuse its existing internalId so log and response stay correlated
	if (error instanceof AppError) {
		logError("[errors]", `[${context}] Internal ID: ${error.internalId}`, error)
		return NextResponse.json(
			{ error: error.publicMessage, internalId: error.internalId },
			{ status: error.statusCode },
		)
	}

	// For all other errors, generate a new internalId
	const internalId = crypto.randomUUID()

	let publicMessage =
		"An unexpected error occurred. Please try again later."
	let statusCode = 500

	if (error instanceof Error) {
		const message = error.message
		const lower = message.toLowerCase()

		if (lower.includes("timed out") || lower.includes("timeout") || lower.includes("econnreset") || lower.includes("fetch failed")) {
			publicMessage = "The AI service is taking too long to respond. Please try again in a moment."
			statusCode = 504
		} else if (isStripeError(error)) {
			publicMessage =
				"Payment processing error. Please try again later."
		} else if (isJwtError(error)) {
			publicMessage =
				"Invalid or expired credit token. Please recover your credits."
			statusCode = 401
		} else if (isQuotaError(message)) {
			publicMessage =
				"API quota exceeded. Please check your billing details or try again later."
			statusCode = 503
		}
	}

	logError("[errors]", `[${context}] Internal ID: ${internalId}`, error)
	return NextResponse.json(
		{ error: publicMessage, internalId },
		{ status: statusCode },
	)
}
