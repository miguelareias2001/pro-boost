import { type NextRequest, NextResponse } from "next/server"
import { getCreditBalance } from "@/lib/credits"
import { handleApiError } from "@/lib/errors"
import { getCreditCookie, clearCreditCookie } from "@/lib/credit-cookie"

export async function GET(req: NextRequest) {
	try {
		// Read token from HttpOnly cookie (preferred) or Authorization header (fallback for migration)
		const token = getCreditCookie(req) ?? (() => {
			const authHeader = req.headers.get("Authorization")
			return authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null
		})()

		// Guard: token required
		if (!token) {
			const response = NextResponse.json(
				{ error: "Authorization token required." },
				{ status: 401 }
			)
			clearCreditCookie(response)
			return response
		}
		const balance = await getCreditBalance(token)

		return NextResponse.json(balance)
	} catch (error) {
		return handleApiError(error, "Balance check")
	}
}
