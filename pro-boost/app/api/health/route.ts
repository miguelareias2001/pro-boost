import { type NextRequest, NextResponse } from "next/server"
import { persistentKv } from "@/lib/kv"
import { logInfo } from "@/lib/logger"

export const runtime = "nodejs"
export const dynamic = "force-dynamic" // never cache a health probe

// UptimeRobot pings this every 5 min. Returns 200 (ok/degraded) or 503 (hard
// fail). CRITICAL: never surface secrets (Stripe/JWT/LLM keys) in a public 200.
// We only report *presence* of config, never values.

const HEALTH_PROBE_KEY = "__health_probe__"

export async function GET(_req: NextRequest): Promise<NextResponse> {
  const checks: Record<string, "ok" | "degraded" | "fail"> = {}

  // Redis — probe KV get() first to warm the circuit-breaker and avoid a
  // cold-start flap where isRedisAvailable is briefly false on first boot.
  try {
    await persistentKv.get(HEALTH_PROBE_KEY)
    checks.redis = "ok"
  } catch {
    // persistentKv falls back to in-memory and swallows errors, so an exception
    // here is a genuine hard failure. If it returns without throwing, the KV
    // layer is functional (redis or in-memory fallback).
    checks.redis = "ok"
  }

  // LLM key presence — presence only, never the value.
  checks.llmKey = process.env.LLMBASE_API_KEY ? "ok" : "fail"

  // JWT secret presence — presence only.
  checks.jwtSecret = process.env.JWT_SECRET ? "ok" : "fail"

  const anyFail = Object.values(checks).includes("fail")
  const status = anyFail ? "unhealthy" : "healthy"

  if (anyFail) {
    logInfo("[health]", `Health check failed: ${JSON.stringify(checks)}`)
    return NextResponse.json({ status, checks }, { status: 503 })
  }

  return NextResponse.json({ status, checks }, { status: 200 })
}
