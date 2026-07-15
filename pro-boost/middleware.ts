/**
 * Global security middleware
 *
 * Adds Content-Security-Policy and other security headers to all responses.
 * Runs on Edge Runtime — no Node.js-specific APIs.
 */

import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export function middleware(req: NextRequest) {
	const pathname = req.nextUrl.pathname
	// Derive locale from the /pt prefix and forward it to server components
	// (read via headers()) so <html lang> matches the route.
	const locale = pathname === "/pt" || pathname.startsWith("/pt/") ? "pt" : "en"
	const requestHeaders = new Headers(req.headers)
	requestHeaders.set("x-path-locale", locale)

	const response = NextResponse.next({ request: { headers: requestHeaders } })

	// 'unsafe-eval' is required by Next.js DEV mode (React Refresh / Fast Refresh runtime uses
	// eval()). Production builds don't need it, so we omit it there to shrink the XSS blast radius.
	const isDev = process.env.NODE_ENV !== "production"

	// Content-Security-Policy
	// - 'unsafe-inline' retained for Next.js + Radix UI (migrate to nonces later)
	// - 'unsafe-eval' DEV ONLY (see above) — never shipped to production
	// - Google Fonts: style-src + font-src
	// - Cloudflare Turnstile requires frame-src + script-src
	// - Stripe requires connect-src + frame-src
	const scriptSrc = [
		"'self'",
		"'unsafe-inline'",
		...(isDev ? ["'unsafe-eval'"] : []),
		"https://challenges.cloudflare.com",
		"https://js.stripe.com",
	].join(" ")

	response.headers.set(
		"Content-Security-Policy",
		[
			"default-src 'self'",
			// js.stripe.com: Stripe.js loader (script) + Elements iframes (frame)
			// hooks.stripe.com: 3DS / redirect iframes
			// r.stripe.com: Stripe.js telemetry (connect)
			`script-src ${scriptSrc}`,
			"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
			"img-src 'self' data: blob: https://*.stripe.com",
			"font-src 'self' data: https://fonts.gstatic.com",
			"connect-src 'self' https://api.stripe.com https://r.stripe.com https://api.llmbase.ai",
			"frame-src https://challenges.cloudflare.com https://js.stripe.com https://hooks.stripe.com",
			"object-src 'none'",
			"base-uri 'self'",
			"form-action 'self'",
		].join("; ")
	)

	return response
}

export const config = {
	matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
