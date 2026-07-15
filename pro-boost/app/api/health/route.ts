import { type NextRequest, NextResponse } from "next/server"
import { persistentKv, isKvDegraded } from "@/lib/kv"
import { logInfo } from "@/lib/logger"

export const runtime = "nodejs"
export const dynamic = "force-dynamic" // never cache a health probe

// UptimeRobot pings every 5 min. Never surface secret values — presence only.

const HEALTH_PROBE_KEY = "__health_probe__"

export async function GET(_req: NextRequest): Promise<NextResponse> {
  const checks: Record<string, "ok" | "degraded" | "fail"> = {}

  // persistentKv swallows Redis errors and falls back to in-memory; isKvDegraded
  // exposes that (JTI replay protection breaks across instances when degraded).
  try {
    await persistentKv.get(HEALTH_PROBE_KEY)
    checks.redis = isKvDegraded() ? "degraded" : "ok"
  } catch {
    checks.redis = "fail"
  }

  checks.llmKey = process.env.LLMBASE_API_KEY ? "ok" : "fail"

  checks.jwtSecret = process.env.JWT_SECRET ? "ok" : "fail"

  const anyFail = Object.values(checks).includes("fail")
  const status = anyFail ? "unhealthy" : "healthy"

  if (anyFail) {
    logInfo("[health]", `Health check failed: ${JSON.stringify(checks)}`)
    // Don't expose which checks failed in 503 response — prevents reconnaissance
    return NextResponse.json({ status: "unhealthy" }, { status: 503 })
  }

  return NextResponse.json({ status, checks }, { status: 200 })
}
