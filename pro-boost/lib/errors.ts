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
// Error categories (non-sensitive, safe for client responses)
// ---------------------------------------------------------------------------

export type ErrorCategory =
  | "ai_service"
  | "auth"
  | "payment"
  | "validation"
  | "ocr"
  | "timeout"
  | "configuration"
  | "unknown"

/**
 * Detect error category from error type and message.
 * Categories are non-sensitive labels used for client-side UI decisions.
 */
function detectCategory(error: unknown): ErrorCategory {
  if (error instanceof AppError) {
    if (error instanceof AuthError) return "auth"
    if (error instanceof PaymentError) return "payment"
    if (error instanceof EvaluationError) return "ai_service"
    if (error instanceof QuotaError) return "ai_service"
    // A missing API key / bad env is a permanent misconfiguration, not a
    // transient "ai_service" blip. Mapping it to its own category keeps the
    // client from showing "usually temporary" for something retries can't fix.
    if (error instanceof ConfigurationError) return "configuration"
  }

  if (!(error instanceof Error)) return "unknown"

  const msg = error.message.toLowerCase()

  // Timeout / network
  if (
    msg.includes("timed out") ||
    msg.includes("timeout") ||
    msg.includes("econnreset") ||
    msg.includes("fetch failed") ||
    msg.includes("abort") ||
    error.name === "AbortError"
  ) {
    return "timeout"
  }

  // JWT / auth
  if (isJwtError(error)) return "auth"

  // Stripe / payment
  if (isStripeError(error)) return "payment"

  // OCR / text extraction
  if (msg.includes("ocr") || msg.includes("extract-text") || msg.includes("could not extract text")) return "ocr"

  // AI service (LLM errors, quota, model issues)
  // IMPORTANT: a provider 400 "does not support the requested features" or
  // "model not found" is a PERMANENT configuration mismatch, not a transient
  // "ai_service" blip. Bucketing it as ai_service would surface 503 + "try
  // again in a moment" — a lie the user retries forever. Catch these first.
  // NOTE: bare "does not exist" is intentionally NOT matched — it appears in many
  // unrelated runtime errors (puppeteer "Target does not exist", file/key lookups,
  // "PaymentIntent does not exist") that are NOT permanent config faults. Only the
  // model-scoped phrasing is bucketed here.
  if (
    msg.includes("does not support the requested features") ||
    msg.includes("model not found") ||
    msg.includes("is not a valid model") ||
    msg.includes("unknown model") ||
    /\bmodel\b[\s\S]{0,40}\bdoes not exist\b/.test(msg)
  ) {
    return "configuration"
  }

  if (
    msg.includes("llmbase") ||
    msg.includes("openai") ||
    msg.includes("model error") ||
    msg.includes("ai model call") ||
    msg.includes("ai response") ||
    isQuotaError(error.message)
  ) {
    return "ai_service"
  }

  // Validation / input
  if (
    msg.includes("missing") ||
    msg.includes("required") ||
    msg.includes("invalid input")
  ) {
    return "validation"
  }

  // Bare AppError (not a specific subclass) carrying a 4xx status — treat as
  // validation so the client gets the contextual validation message instead of
  // the generic "unknown" path. More specific matches above (ocr, ai_service,
  // auth, payment) win when the message signals them, so this only catches the
  // remainder, e.g. "No resume content provided." (400).
  if (error instanceof AppError && (error.statusCode === 400 || error.statusCode === 422)) {
    return "validation"
  }

  return "unknown"
}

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
	public readonly retriable: boolean

	constructor(message: string, retriable: boolean = false) {
		super(
			message,
			"Resume evaluation failed. Please try again.",
			500,
		)
		this.name = "EvaluationError"
		this.retriable = retriable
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
		const msg = error.message.toLowerCase()
		return msg.includes("expired") && (msg.includes("jwt") || msg.includes("token") || msg.includes("claim"))
	}
	return false
}

/** Detect API quota / rate-limit errors */
function isQuotaError(message: string): boolean {
	const lower = message.toLowerCase()
	return lower.includes("quota") || lower.includes("rate limit") || lower.includes("429")
}

// ---------------------------------------------------------------------------
// Main handler — use this in every API route catch block
// ---------------------------------------------------------------------------

export function handleApiError(
	error: unknown,
	context: string,
	extra?: Record<string, unknown>,
): NextResponse {
	const category = detectCategory(error)

	// For AppError, reuse its existing internalId so log and response stay correlated
	if (error instanceof AppError) {
		logError("[errors]", `[${context}] ID: ${error.internalId} category: ${category}`, {
			name: error.name,
			message: error.message,
			stack: error.stack,
			...extra,
		})
		return NextResponse.json(
			{ error: error.publicMessage, internalId: error.internalId, category },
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
		} else if (category === "configuration") {
			// Permanent server-side misconfiguration (wrong model, missing env). NOT
			// retryable — the user cannot fix this by trying again, so do NOT say
			// "try again in a moment". Support is notified via the internalId log.
			publicMessage =
				"We're experiencing a service issue. Our team has been notified — please contact support if it persists."
			statusCode = 500
		} else if (category === "ai_service") {
			// LLMBase/model upstream failures (502 backend unavailable, 402 insufficient balance,
			// model errors, empty/truncated output). Surface a friendly, retryable message instead
			// of the generic fallback so the user never sees "An unexpected error occurred".
			// Checked AFTER quota so rate-limit/429 keeps its more specific billing message.
			publicMessage = "The AI service is temporarily unavailable. Please try again in a moment."
			statusCode = 503
		}
	}

	logError("[errors]", `[${context}] ID: ${internalId} category: ${category}`, {
		...(error instanceof Error
			? { name: error.name, message: error.message, stack: error.stack }
			: { value: String(error) }),
		...extra,
	})
	return NextResponse.json(
		{ error: publicMessage, internalId, category },
		{ status: statusCode },
	)
}
