import { type NextRequest, NextResponse } from "next/server"
import { quickCheckScore } from "@/lib/quick-check/score"
import { rateLimit, getClientIp } from "@/lib/rate-limit"
import { validateCsrfRequest } from "@/lib/csrf-middleware"
import { logWarn } from "@/lib/logger"

export const runtime = "nodejs"
export const maxDuration = 10 // deterministic — should finish in milliseconds

// Free tier caps. Allow a handful per IP/day (households/shared offices) and
// one per email/day. No credit consumed — this is the lead magnet.
const IP_DAILY_MAX = 5
const EMAIL_DAILY_MAX = 1
const DAY_MS = 24 * 60 * 60 * 1000

const MIN_RESUME_CHARS = 100

export async function POST(req: NextRequest): Promise<NextResponse> {
  // CSRF — same double-submit guard as the rest of the mutating endpoints.
  const csrfResult = validateCsrfRequest(req)
  if (!csrfResult.valid) {
    return NextResponse.json(
      { error: "Invalid security token. Please refresh the page and try again." },
      { status: 403 },
    )
  }

  let body: { resumeText?: string; targetRole?: string; jobDescription?: string; email?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 })
  }

  const resumeText = (body.resumeText || "").trim()
  if (resumeText.length < MIN_RESUME_CHARS) {
    return NextResponse.json(
      { error: `Please paste at least ${MIN_RESUME_CHARS} characters of your resume.` },
      { status: 400 },
    )
  }

  // --- Rate limit: per-IP, plus per-email when an email is provided ---
  const ip = getClientIp(req)
  const ipCheck = await rateLimit(`quickcheck:ip:${ip}`, IP_DAILY_MAX, DAY_MS)
  if (!ipCheck.allowed) {
    logWarn("[quick-check]", `IP rate limit hit`, { ip: ip.slice(0, 8) })
    return NextResponse.json(
      {
        error:
          "You've reached the free Quick-Check limit for today. Try again tomorrow, or get the full AI report with credits.",
        retryAfterMs: ipCheck.retryAfterMs,
      },
      { status: 429 },
    )
  }

  if (body.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
    const emailKey = body.email.toLowerCase().trim()
    // Bound email length to prevent abnormally long rate-limit keys (RFC 5321 max is 254, use 200 for safety)
    if (emailKey.length > 200) {
      return NextResponse.json({ error: "Email address too long." }, { status: 400 })
    }
    const emailCheck = await rateLimit(`quickcheck:email:${emailKey}`, EMAIL_DAILY_MAX, DAY_MS)
    if (!emailCheck.allowed) {
      return NextResponse.json(
        {
          error:
            "This email has already used its free Quick-Check today. Get the full AI report with credits.",
          retryAfterMs: emailCheck.retryAfterMs,
        },
        { status: 429 },
      )
    }
  }

  // --- Score (deterministic, no LLM) ---
  const result = quickCheckScore({
    resumeText,
    targetRole: body.targetRole?.trim() || undefined,
    jobDescription: body.jobDescription?.trim() || undefined,
  })

  return NextResponse.json(result)
}
