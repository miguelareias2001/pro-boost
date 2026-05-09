import { NextRequest, NextResponse } from "next/server"
import { logDebug } from "./logger"

export const CREDIT_COOKIE_NAME = "__Host-credit-token"
const CREDIT_COOKIE_MAX_AGE = 90 * 24 * 60 * 60 // 90 days in seconds

const cookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
  path: "/",
}

/**
 * Set the credit token as an HttpOnly cookie on a NextResponse.
 * Call this BEFORE returning the response from your route handler.
 */
export function setCreditCookie(response: NextResponse, jwt: string): void {
  logDebug("[credit-cookie]", "Credit cookie set")
  response.cookies.set({
    name: CREDIT_COOKIE_NAME,
    value: jwt,
    ...cookieOptions,
    maxAge: CREDIT_COOKIE_MAX_AGE,
  })
}

/**
 * Get the credit token from the cookie on a NextRequest.
 * Returns null if not found.
 */
export function getCreditCookie(request: NextRequest): string | null {
  const cookie = request.cookies.get(CREDIT_COOKIE_NAME)
  return cookie?.value ?? null
}

/**
 * Clear the credit token cookie on a NextResponse.
 * Call this on 401 responses to remove invalid tokens.
 */
export function clearCreditCookie(response: NextResponse): void {
  logDebug("[credit-cookie]", "Credit cookie cleared")
  response.cookies.set({
    name: CREDIT_COOKIE_NAME,
    value: "",
    ...cookieOptions,
    maxAge: 0,
  })
}
