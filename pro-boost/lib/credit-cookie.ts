import { NextRequest, NextResponse } from "next/server"
import { logDebug } from "./logger"

const CREDIT_COOKIE_MAX_AGE = 90 * 24 * 60 * 60 // 90 days in seconds

function isHttpsRequest(request: NextRequest): boolean {
  const proto = request.headers.get("x-forwarded-proto")
  if (proto) return proto === "https"
  return request.url.startsWith("https://")
}

export function getCreditCookieName(request: NextRequest): string {
  return isHttpsRequest(request) ? "__Host-credit-token" : "credit-token"
}

function getCookieOptions(request: NextRequest) {
  return {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "strict" as const,
    path: "/",
  }
}

export function setCreditCookie(request: NextRequest, response: NextResponse, jwt: string): void {
  logDebug("[credit-cookie]", "Credit cookie set")
  response.cookies.set({
    name: getCreditCookieName(request),
    value: jwt,
    ...getCookieOptions(request),
    maxAge: CREDIT_COOKIE_MAX_AGE,
  })
}

export function getCreditCookie(request: NextRequest): string | null {
  const cookie = request.cookies.get(getCreditCookieName(request))
  return cookie?.value ?? null
}

export function clearCreditCookie(request: NextRequest, response: NextResponse): void {
  logDebug("[credit-cookie]", "Credit cookie cleared")
  response.cookies.set({
    name: getCreditCookieName(request),
    value: "",
    ...getCookieOptions(request),
    maxAge: 0,
  })
}
