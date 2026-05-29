import { type NextRequest, NextResponse } from "next/server"
import { getCreditBalance } from "@/lib/credits"
import { handleApiError } from "@/lib/errors"
import { clearCreditCookie } from "@/lib/credit-cookie"
import { logDebug, logInfo, logWarn } from "@/lib/logger"
import { extractCreditToken } from "@/lib/request-utils"

export async function GET(req: NextRequest) {
	try {
		const token = extractCreditToken(req)

		// Guard: token required
		if (!token) {
			logWarn("[balance]", "No credit token provided")
			const response = NextResponse.json(
				{ error: "Authorization token required." },
				{ status: 401 }
			)
			clearCreditCookie(req, response)
			return response
		}
		logDebug("[balance]", "Balance check requested")
		const balance = await getCreditBalance(token)

		logInfo("[balance]", "Balance returned", { remaining: balance.remaining, used: balance.used, total: balance.total })
		return NextResponse.json(balance)
	} catch (error) {
		return handleApiError(error, "Balance check")
	}
}
