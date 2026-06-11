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

export const CSRF_HEADER_NAME = "x-csrf-token"

import { isHttpsRequest, isSecureCookieRequest } from "./request-utils"

/**
 * Cookie name is request-aware:
 * - HTTPS → __Host- prefix (enforces Secure + Path=/ + no Domain)
 * - HTTP  → plain name (works on localhost without Secure flag)
 */
export function getCsrfCookieName(request: Request): string {
  return isHttpsRequest(request) ? "__Host-csrf-token" : "csrf-token"
}

/** Cookie options matched to the request's transport security.
 *  In production, Secure is always forced even over HTTP (e.g. behind a
 *  misconfigured proxy). Test and development environments allow non-Secure
 *  so cookies work over plain HTTP (CI, localhost dev servers).
 */
export function getCsrfCookieOptions(request: Request) {
  const secure = isSecureCookieRequest(request)
  return {
    httpOnly: false,
    secure,
    sameSite: "strict" as const,
    path: "/",
  }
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
