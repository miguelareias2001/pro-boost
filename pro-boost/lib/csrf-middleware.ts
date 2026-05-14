/**
 * CSRF validation utility for API routes.
 *
 * Replaces the Edge Runtime middleware which triggered:
 *   EvalError: Code generation from strings disallowed for this context
 *
 * This module runs in Node.js runtime only — no Edge Runtime constraints.
 * Uses charCodeAt XOR for constant-time comparison (avoids TextEncoder
 * which can trigger webpack's eval-based bundling in Edge).
 *
 * Strategy: Double-submit cookie pattern
 *   Cookie: __Host-csrf-token (set by GET /api/csrf-token)
 *   Header: x-csrf-token (client reads cookie, sends as header)
 */

import { getCsrfCookieName, CSRF_HEADER_NAME } from "@/lib/csrf"
import { logDebug, logWarn } from "@/lib/logger"

type CsrfResult = { valid: true } | { valid: false; error: string }

/**
 * Validate CSRF token from a Request object.
 *
 * Call this at the top of any POST handler that needs CSRF protection:
 *   const csrfResult = validateCsrfRequest(request)
 *   if (!csrfResult.valid) {
 *     return NextResponse.json({ error: csrfResult.error }, { status: 403 })
 *   }
 */
export function validateCsrfRequest(request: Request): CsrfResult {
  const cookieHeader = request.headers.get("cookie") ?? ""
  const cookieValue = extractCookie(cookieHeader, getCsrfCookieName(request))
  const headerValue = request.headers.get(CSRF_HEADER_NAME)

  if (!cookieValue || !headerValue) {
    logWarn("[csrf]", "CSRF validation failed — missing token", { hasCookie: !!cookieValue, hasHeader: !!headerValue })
    return { valid: false, error: "Missing CSRF token" }
  }

  if (!tokensMatch(cookieValue, headerValue)) {
    logWarn("[csrf]", "CSRF validation failed — token mismatch")
    return { valid: false, error: "Invalid CSRF token" }
  }

  logDebug("[csrf]", "CSRF validation passed")
  return { valid: true }
}

/** Extract a named cookie value from a Cookie header string. */
function extractCookie(cookieHeader: string, name: string): string | null {
  const prefix = `${name}=`
  const entry = cookieHeader
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(prefix))

  return entry?.slice(prefix.length) ?? null
}

/**
 * Constant-time comparison using charCodeAt.
 * No early exit on content mismatch — only length differs are visible.
 */
function tokensMatch(a: string, b: string): boolean {
  if (a.length !== b.length) return false

  let mismatch = 0
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return mismatch === 0
}
