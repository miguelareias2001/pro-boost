import { NextRequest, NextResponse } from "next/server"
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, validateCsrfToken } from "@/lib/csrf"

/** Paths excluded from CSRF validation (they have their own auth) */
const EXCLUDED_PATHS = [
  "/api/webhooks/stripe",
  "/api/cron/",
  "/api/csrf-token",
]

/** Mutating HTTP methods that require CSRF validation */
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Only validate API routes
  if (!pathname.startsWith("/api/")) {
    return NextResponse.next()
  }

  // Skip excluded paths
  if (EXCLUDED_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next()
  }

  // Only validate mutating methods
  if (!MUTATING_METHODS.has(request.method)) {
    return NextResponse.next()
  }

  // Double-submit cookie pattern: compare cookie vs header
  const cookieValue = request.cookies.get(CSRF_COOKIE_NAME)?.value ?? null
  const headerValue = request.headers.get(CSRF_HEADER_NAME)

  if (!validateCsrfToken(cookieValue, headerValue)) {
    return NextResponse.json(
      {
        error: "CSRF validation failed",
        message: "Missing or invalid CSRF token. Please refresh the page and try again.",
      },
      { status: 403 }
    )
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
}
