import { NextRequest, NextResponse } from "next/server"
import { generateCsrfToken, getCsrfCookieName, getCsrfCookieOptions } from "@/lib/csrf"
import { rateLimit, getClientIp } from "@/lib/rate-limit"
import { logDebug } from "@/lib/logger"

export async function GET(request: NextRequest) {
  // Rate limit: 20 requests per minute per IP
  const ip = getClientIp(request)
  const { allowed } = await rateLimit(`csrf-token:${ip}`, 20, 60_000)
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 }
    )
  }

  logDebug("[csrf]", "CSRF token requested", { ip })

  const token = generateCsrfToken()
  const cookieName = getCsrfCookieName(request)
  const cookieOptions = getCsrfCookieOptions(request)

  const response = NextResponse.json({ token })
  response.cookies.set(cookieName, token, {
    ...cookieOptions,
    maxAge: 60 * 60 * 24, // 24 hours
  })

  return response
}
