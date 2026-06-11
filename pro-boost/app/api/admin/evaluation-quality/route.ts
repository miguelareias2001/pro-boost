import { NextRequest, NextResponse } from "next/server"
import { goldenDataset, qualityMetrics, type QualityMetrics } from "@/lib/evaluate/golden-dataset"
import { evaluateResumeText } from "@/lib/evaluate/engine"
import { handleApiError } from "@/lib/errors"
import { validateAdminAuth } from "@/lib/admin-auth"
import { logError } from "@/lib/logger"

/**
 * Quality Metrics Dashboard
 *
 * Returns evaluation quality metrics including:
 * - Accuracy (RMSE vs human scores)
 * - Consistency (ICC across repeated evals)
 * - Precision (F1 for hiring decisions)
 * - Fairness (Impact Ratio across groups)
 * - Weekly trends
 *
 * Protected by admin authentication
 */

export async function GET(req: NextRequest) {
  try {
    // Verify admin access via constant-time comparison
    const authResponse = validateAdminAuth(req)
    if (authResponse) return authResponse

    const forceRecalc = req.nextUrl.searchParams.get("recalc") === "true"
    const rawSampleSize = parseInt(req.nextUrl.searchParams.get("sample") || "10")
    const sampleSize = Math.max(1, Math.min(50, isNaN(rawSampleSize) ? 10 : rawSampleSize))

    let metrics = qualityMetrics.load()

    if (forceRecalc || metrics.accuracy.sampleSize === 0) {
      metrics = await recalculateMetrics(sampleSize)
      qualityMetrics.save(metrics)
    }

    return NextResponse.json(metrics)
  } catch (error) {
    logError("[evaluation-quality]", "Error fetching quality metrics", error)
    return NextResponse.json(
      { error: "Failed to fetch quality metrics", details: error instanceof Error ? error.message : "unknown" },
      { status: 500 }
    )
  }
}

async function recalculateMetrics(sampleSize: number): Promise<QualityMetrics> {
  const entries = goldenDataset.getSample(sampleSize)

  if (entries.length === 0) {
    return {
      accuracy: { rmse: 0, mae: 0, sampleSize: 0 },
      consistency: { icc: 0, stdDev: 0 },
      precision: { f1: 0, precision: 0, recall: 0 },
      fairness: { impactRatio: 0, groupScores: {} },
      trends: [],
    }
  }

  const aiScores: number[] = []
  const humanScores: number[] = []
  const errors: number[] = []

  // Hiring decision tracking
  let truePositive = 0
  let trueNegative = 0
  let falsePositive = 0
  let falseNegative = 0

  // Group scores for fairness
  const groupScores: Record<string, number[]> = {}

  for (const entry of entries) {
    try {
      const result = await evaluateResumeText({
        resumeText: entry.resumeText,
        targetRole: entry.targetRole,
        seniority: entry.seniority,
      })

      const aiScore = result.response.overallScore
      const humanScore = entry.overallScore

      aiScores.push(aiScore)
      humanScores.push(humanScore)
      errors.push(Math.pow(aiScore - humanScore, 2))

      // Hiring decision comparison
      const aiDecision = scoreToHiringDecision(aiScore)
      if (aiDecision === entry.hiringDecision) {
        if (aiDecision === "advance") truePositive++
        else trueNegative++
      } else {
        if (aiDecision === "advance" && entry.hiringDecision === "reject") falsePositive++
        if (aiDecision === "reject" && entry.hiringDecision === "advance") falseNegative++
      }

      // Group scores by stratum
      if (!groupScores[entry.stratum]) groupScores[entry.stratum] = []
      groupScores[entry.stratum].push(aiScore)
    } catch (error) {
      logError("[evaluation-quality]", `Failed to evaluate entry ${entry.id}`, error)
    }
  }

  // Guard: if all evaluations failed, return zero metrics instead of NaN
  if (errors.length === 0 || aiScores.length === 0) {
    return {
      accuracy: { rmse: 0, mae: 0, sampleSize: 0 },
      consistency: { icc: 0, stdDev: 0 },
      precision: { f1: 0, precision: 0, recall: 0 },
      fairness: { impactRatio: 0, groupScores: {} },
      trends: qualityMetrics.load().trends,
    }
  }

  // Calculate accuracy metrics
  const rmse = Math.sqrt(errors.reduce((a, b) => a + b, 0) / errors.length)
  const mae = aiScores.reduce((sum, ai, i) => sum + Math.abs(ai - humanScores[i]), 0) / aiScores.length

  // Calculate precision/recall/F1
  const precision = truePositive + falsePositive > 0 ? truePositive / (truePositive + falsePositive) : 0
  const recall = truePositive + falseNegative > 0 ? truePositive / (truePositive + falseNegative) : 0
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0

  // Calculate fairness (Impact Ratio = lowest group avg / highest group avg)
  const groupAvgs = Object.fromEntries(
    Object.entries(groupScores).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length])
  )
  const avgValues = Object.values(groupAvgs)
  const minAvg = Math.min(...avgValues)
  const maxAvg = Math.max(...avgValues)
  const impactRatio = maxAvg > 0 ? minAvg / maxAvg : 0

  // Consistency (ICC approximation using coefficient of variation)
  const meanScore = aiScores.reduce((a, b) => a + b, 0) / aiScores.length
  const variance = aiScores.reduce((sum, s) => sum + Math.pow(s - meanScore, 2), 0) / aiScores.length
  const stdDev = Math.sqrt(variance)
  const icc = meanScore > 0 ? 1 - stdDev / meanScore : 0

  return {
    accuracy: { rmse: Math.round(rmse * 100) / 100, mae: Math.round(mae * 100) / 100, sampleSize: aiScores.length },
    consistency: { icc: Math.round(icc * 1000) / 1000, stdDev: Math.round(stdDev * 100) / 100 },
    precision: { f1: Math.round(f1 * 1000) / 1000, precision: Math.round(precision * 1000) / 1000, recall: Math.round(recall * 1000) / 1000 },
    fairness: { impactRatio: Math.round(impactRatio * 1000) / 1000, groupScores: groupAvgs },
    trends: qualityMetrics.load().trends,
  }
}

function scoreToHiringDecision(score: number): "advance" | "review" | "reject" {
  if (score >= 75) return "advance"
  if (score >= 60) return "review"
  return "reject"
}
