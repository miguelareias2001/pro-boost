import { type NextRequest, NextResponse } from "next/server"
import { getCreditBalance } from "@/lib/credits"
import { handleApiError } from "@/lib/errors"

export async function GET(req: NextRequest) {
	try {
		const authHeader = req.headers.get("Authorization")

		// Guard: Bearer token required
		if (!authHeader?.startsWith("Bearer ")) {
			return NextResponse.json(
				{ error: "Authorization token required. Provide a Bearer token in the Authorization header." },
				{ status: 401 }
			)
		}

		const token = authHeader.substring(7)
		const balance = await getCreditBalance(token)

		return NextResponse.json(balance)
	} catch (error) {
		return handleApiError(error, "Balance check")
	}
}
