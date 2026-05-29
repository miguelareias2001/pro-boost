/**
 * Quality Test Runner
 *
 * Evaluates AI model against golden dataset and produces quality metrics.
 *
 * Run: npx tsx scripts/run-quality-test.ts
 *
 * Options:
 *   --sample N    Test against N samples (default: all)
 *   --stratum S   Test specific stratum only
 *   --verbose     Show detailed results
 */

import { goldenDataset } from "@/lib/evaluate/golden-dataset"
import { evaluateResumeText } from "@/lib/evaluate/engine"
import type { GoldenDatasetEntry } from "@/lib/evaluate/golden-dataset"

interface TestResult {
  entryId: string
  stratum: string
  aiScore: number
  humanScore: number
  error: number
  aiDecision: string
  humanDecision: string
  decisionMatch: boolean
  criteriaErrors: Array<{ id: string; ai: number; human: number; error: number }>
}

interface QualityReport {
  timestamp: string
  sampleSize: number
  accuracy: {
    rmse: number
    mae: number
    maxError: number
    minError: number
  }
  consistency: {
    stdDev: number
    meanScore: number
    cv: number // Coefficient of variation
  }
  precision: {
    accuracy: number
    truePositive: number
    trueNegative: number
    falsePositive: number
    falseNegative: number
  }
  criteriaAnalysis: Array<{
    id: string
    rmse: number
    mae: number
  }>
  byStratum: Record<string, {
    count: number
    rmse: number
    mae: number
  }>
  results: TestResult[]
}

const args = process.argv.slice(2)
const sampleSize = parseInt(args.find((a) => a.startsWith("--sample="))?.split("=")[1] || "0") || undefined
const stratumFilter = args.find((a) => a.startsWith("--stratum="))?.split("=")[1]
const verbose = args.includes("--verbose")

function scoreToHiringDecision(score: number): string {
  if (score >= 75) return "advance"
  if (score >= 60) return "review"
  return "reject"
}

async function runQualityTest(): Promise<QualityReport> {
  console.log("🧪 Running Quality Test against Golden Dataset\n")

  let entries = goldenDataset.getAll()
  if (stratumFilter) {
    entries = entries.filter((e) => e.stratum === stratumFilter)
  }
  if (sampleSize && sampleSize < entries.length) {
    entries = entries.slice(0, sampleSize)
  }

  console.log(`📊 Testing ${entries.length} entries...`)
  if (stratumFilter) console.log(`   Stratum: ${stratumFilter}`)
  console.log("")

  const results: TestResult[] = []
  const criteriaErrors: Map<string, number[]> = new Map()
  const stratumResults: Map<string, number[]> = new Map()

  let truePositive = 0,
    trueNegative = 0,
    falsePositive = 0,
    falseNegative = 0

  for (const entry of entries) {
    process.stdout.write(`  Testing ${entry.id}... `)

    try {
      const evalResult = await evaluateResumeText({
        resumeText: entry.resumeText,
        targetRole: entry.targetRole,
        seniority: entry.seniority,
      })

      const aiScore = evalResult.response.overallScore
      const humanScore = entry.overallScore
      const error = aiScore - humanScore

      const aiDecision = scoreToHiringDecision(aiScore)
      const humanDecision = entry.hiringDecision
      const decisionMatch = aiDecision === humanDecision

      if (decisionMatch) {
        if (aiDecision === "advance") truePositive++
        else trueNegative++
      } else {
        if (aiDecision === "advance" && humanDecision === "reject") falsePositive++
        if (aiDecision === "reject" && humanDecision === "advance") falseNegative++
      }

      // Track per-criterion errors
      const criteriaMap = new Map(entry.criteria.map((c) => [c.id, c.score]))
      for (const aiCrit of evalResult.response.criteria) {
        const humanScore = criteriaMap.get(aiCrit.id) ?? 0
        const aiScore = Number(aiCrit.score) || 0
        const critError = aiScore - humanScore
        if (!criteriaErrors.has(aiCrit.id)) criteriaErrors.set(aiCrit.id, [])
        criteriaErrors.get(aiCrit.id)!.push(Math.abs(critError))
      }

      // Track stratum results
      if (!stratumResults.has(entry.stratum)) stratumResults.set(entry.stratum, [])
      stratumResults.get(entry.stratum)!.push(Math.abs(error))

      results.push({
        entryId: entry.id,
        stratum: entry.stratum,
        aiScore,
        humanScore,
        error,
        aiDecision,
        humanDecision,
        decisionMatch,
        criteriaErrors: entry.criteria.map((hc) => {
          const aiCrit = evalResult.response.criteria.find((c) => c.id === hc.id)
          return {
            id: hc.id,
            ai: aiCrit?.score ?? 0,
            human: hc.score,
            error: (aiCrit?.score ?? 0) - hc.score,
          }
        }),
      })

      const status = decisionMatch ? "✅" : "⚠️"
      console.log(`${status} AI:${aiScore} Human:${humanScore} (${error >= 0 ? "+" : ""}${error})`)
    } catch (err) {
      console.log(`❌ Error: ${err}`)
    }
  }

  // Calculate metrics
  const errors = results.map((r) => r.error)
  const absErrors = results.map((r) => Math.abs(r.error))
  const aiScores = results.map((r) => r.aiScore)

  const rmse = Math.sqrt(errors.reduce((sum, e) => sum + e * e, 0) / errors.length)
  const mae = absErrors.reduce((sum, e) => sum + e, 0) / absErrors.length
  const maxError = Math.max(...absErrors)
  const minError = Math.min(...absErrors)

  const meanScore = aiScores.reduce((a, b) => a + b, 0) / aiScores.length
  const variance = aiScores.reduce((sum, s) => sum + Math.pow(s - meanScore, 2), 0) / aiScores.length
  const stdDev = Math.sqrt(variance)
  const cv = meanScore > 0 ? (stdDev / meanScore) * 100 : 0

  const decisionAccuracy = results.filter((r) => r.decisionMatch).length / results.length

  // Criteria analysis
  const criteriaAnalysis = Array.from(criteriaErrors.entries()).map(([id, errs]) => ({
    id,
    rmse: Math.sqrt(errs.reduce((sum, e) => sum + e * e, 0) / errs.length),
    mae: errs.reduce((sum, e) => sum + e, 0) / errs.length,
  }))

  // By stratum
  const byStratum: Record<string, { count: number; rmse: number; mae: number }> = {}
  const stratumEntries = Array.from(stratumResults.entries())
  for (const [stratum, errs] of stratumEntries) {
    byStratum[stratum] = {
      count: errs.length,
      rmse: Math.sqrt(errs.reduce((sum, e) => sum + e * e, 0) / errs.length),
      mae: errs.reduce((sum, e) => sum + e, 0) / errs.length,
    }
  }

  const report: QualityReport = {
    timestamp: new Date().toISOString(),
    sampleSize: results.length,
    accuracy: {
      rmse: Math.round(rmse * 100) / 100,
      mae: Math.round(mae * 100) / 100,
      maxError: Math.round(maxError * 100) / 100,
      minError: Math.round(minError * 100) / 100,
    },
    consistency: {
      stdDev: Math.round(stdDev * 100) / 100,
      meanScore: Math.round(meanScore * 100) / 100,
      cv: Math.round(cv * 10) / 10,
    },
    precision: {
      accuracy: Math.round(decisionAccuracy * 1000) / 1000,
      truePositive,
      trueNegative,
      falsePositive,
      falseNegative,
    },
    criteriaAnalysis,
    byStratum,
    results: verbose ? results : [],
  }

  return report
}

function printReport(report: QualityReport): void {
  console.log("\n" + "=".repeat(60))
  console.log("QUALITY REPORT")
  console.log("=".repeat(60))
  console.log(`Timestamp: ${report.timestamp}`)
  console.log(`Sample Size: ${report.sampleSize}`)
  console.log("")

  console.log("📈 ACCURACY")
  console.log(`  RMSE: ${report.accuracy.rmse} (target: ≤10)`)
  console.log(`  MAE:  ${report.accuracy.mae}`)
  console.log(`  Range: [${report.accuracy.minError}, ${report.accuracy.maxError}]`)
  console.log("")

  console.log("🔄 CONSISTENCY")
  console.log(`  Std Dev: ${report.consistency.stdDev}`)
  console.log(`  Mean: ${report.consistency.meanScore}`)
  console.log(`  CV: ${report.consistency.cv}%`)
  console.log("")

  console.log("🎯 PRECISION (Hiring Decisions)")
  console.log(`  Accuracy: ${(report.precision.accuracy * 100).toFixed(1)}%`)
  console.log(`  TP: ${report.precision.truePositive} | TN: ${report.precision.trueNegative}`)
  console.log(`  FP: ${report.precision.falsePositive} | FN: ${report.precision.falseNegative}`)
  console.log("")

  console.log("📊 BY CRITERION")
  console.log("  Criterion".padEnd(30) + "RMSE".padEnd(10) + "MAE")
  console.log("  " + "-".repeat(48))
  for (const c of report.criteriaAnalysis.sort((a, b) => b.rmse - a.rmse)) {
    console.log(`  ${c.id.padEnd(30)}${c.rmse.toFixed(2).padEnd(10)}${c.mae.toFixed(2)}`)
  }
  console.log("")

  if (Object.keys(report.byStratum).length > 0) {
    console.log("📂 BY STRATUM")
    console.log("  Stratum".padEnd(20) + "Count".padEnd(8) + "RMSE".padEnd(8) + "MAE")
    console.log("  " + "-".repeat(44))
    for (const [stratum, stats] of Object.entries(report.byStratum)) {
      console.log(`  ${stratum.padEnd(20)}${stats.count.toString().padEnd(8)}${stats.rmse.toFixed(2).padEnd(8)}${stats.mae.toFixed(2)}`)
    }
    console.log("")
  }

  // Target assessment
  const targets = {
    rmse: report.accuracy.rmse <= 10,
    consistency: report.consistency.cv <= 15,
    decision: report.precision.accuracy >= 0.7,
  }

  console.log("🎯 TARGETS")
  console.log(`  RMSE ≤ 10:        ${targets.rmse ? "✅" : "❌"} (${report.accuracy.rmse})`)
  console.log(`  Consistency CV:   ${targets.consistency ? "✅" : "❌"} (${report.consistency.cv}%)`)
  console.log(`  Decision ≥ 70%:   ${targets.decision ? "✅" : "❌"} (${(report.precision.accuracy * 100).toFixed(1)}%)`)
  console.log("")

  const allMet = Object.values(targets).every((v) => v)
  console.log("=".repeat(60))
  console.log(allMet ? "✅ ALL TARGETS MET" : "⚠️ SOME TARGETS NOT MET")
  console.log("=".repeat(60))
}

async function main() {
  const report = await runQualityTest()
  printReport(report)

  if (verbose && report.results.length > 0) {
    console.log("\n📋 DETAILED RESULTS")
    for (const r of report.results) {
      console.log(`\n${r.entryId} [${r.stratum}]`)
      console.log(`  Overall: AI=${r.aiScore} Human=${r.humanScore} Error=${r.error >= 0 ? "+" : ""}${r.error}`)
      console.log(`  Decision: AI=${r.aiDecision} Human=${r.humanDecision} ${r.decisionMatch ? "✅" : "❌"}`)
    }
  }
}

main().catch(console.error)
