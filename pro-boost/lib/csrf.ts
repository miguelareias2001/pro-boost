/**
 * CSRF token constants and utilities for double-submit cookie pattern.
 *
 * Uses only Web Crypto API (crypto.getRandomValues) for Edge Runtime compatibility.
 * Works in both Edge Runtime (middleware) and Node.js runtime (API routes).
 *
 * Strategy:
 *   1. Server issues a random token via GET /api/csrf-token
 *   2. Token is set as a cookie (__Host-csrf-token) AND returned in JSON body
 *   3. Client reads the cookie and sends it back as x-csrf-token header on mutating requests
 *   4. Middleware compares cookie value vs header value
 *
 * The __Host- prefix enforces Secure, Path=/, no Domain attribute.
 */

export const CSRF_COOKIE_NAME = "__Host-csrf-token"
export const CSRF_HEADER_NAME = "x-csrf-token"

/** Cookie options — httpOnly must be false so client JS can read it */
export const CSRF_COOKIE_OPTIONS = {
  httpOnly: false,
  secure: true,
  sameSite: "strict" as const,
  path: "/",
}

/**
 * Generate a cryptographically random CSRF token (64 hex chars = 32 bytes).
 * Uses Web Crypto API for Edge Runtime compatibility.
 */
export function generateCsrfToken(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

/**
 * Constant-time comparison of two strings to prevent timing attacks.
 * Returns true if both strings are equal length and content.
 *
 * Uses manual XOR comparison (Web Crypto compatible, no Node.js imports needed).
 */
export function validateCsrfToken(cookieValue: string | null, headerValue: string | null): boolean {
  if (!cookieValue || !headerValue) return false
  if (cookieValue.length !== headerValue.length) return false

  const a = new TextEncoder().encode(cookieValue)
  const b = new TextEncoder().encode(headerValue)

  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i]
  }
  return result === 0
}
