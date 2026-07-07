/**
 * Admin authentication utility
 *
 * Provides constant-time bearer token verification for admin endpoints.
 * Prevents timing attacks and enforces minimum token length.
 */

import { NextResponse } from "next/server"
import { logError } from "./logger"
import { safeCompare } from "./request-utils"

/**
 * Validate admin authentication from request headers.
 * Uses constant-time comparison to prevent timing attacks.
 *
 * @returns null if auth passed, or a NextResponse with 401 if auth failed.
 */
export function validateAdminAuth(req: Request): NextResponse | null {
	const token = process.env.ADMIN_API_TOKEN

	if (!token) {
		logError("[admin-auth]", "ADMIN_API_TOKEN not configured — all admin requests rejected")
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
	}

	if (token.length < 32) {
		logError("[admin-auth]", `ADMIN_API_TOKEN is only ${token.length} chars — minimum 32 required`)
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
	}

	const header = req.headers.get("authorization")
	if (!header) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
	}

	// Constant-time comparison via shared utility
	if (!safeCompare(header, `Bearer ${token}`)) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
	}

	return null // auth passed
}
