import type { EnhancedEvaluateResumeResponse, EnhancedEvaluateResumeResponseCriterion } from "@/lib/types"
import { logDebug } from "@/lib/logger"

/**
 * Performance band classification based on score
 */
export interface PerformanceBand {
  level: "excellent" | "good" | "fair" | "needs-work"
  color: string
  percentile: string
}

export function getPerformanceBand(score: number): PerformanceBand {
  if (score >= 86) {
    return {
      level: "excellent",
      color: "blue",
      percentile: "top 10%",
    }
  }
  if (score >= 71) {
    return {
      level: "good",
      color: "green",
      percentile: "top 30%",
    }
  }
  if (score >= 51) {
    return {
      level: "fair",
      color: "yellow",
      percentile: "top 60%",
    }
  }
  return {
    level: "needs-work",
    color: "red",
    percentile: "bottom 40%",
  }
}

/**
 * Score distribution analysis
 */
export interface ScoreDistribution {
  mean: number
  median: number
  stdDev: number
  min: number
  max: number
  range: number
  strengths: string[]
  weaknesses: string[]
}

export function analyzeScoreDistribution(criteria: EnhancedEvaluateResumeResponseCriterion[]): ScoreDistribution {
  const scores = criteria.map((c) => c.score)

  const mean = scores.reduce((a, b) => a + b, 0) / scores.length
  const sortedScores = [...scores].sort((a, b) => a - b)
  const median = sortedScores[Math.floor(sortedScores.length / 2)]

  const variance = scores.reduce((acc, score) => acc + Math.pow(score - mean, 2), 0) / scores.length
  const stdDev = Math.sqrt(variance)

  const min = Math.min(...scores)
  const max = Math.max(...scores)

  const distribution: ScoreDistribution = {
    mean: Math.round(mean * 10) / 10,
    median: Math.round(median * 10) / 10,
    stdDev: Math.round(stdDev * 10) / 10,
    min,
    max,
    range: max - min,
    strengths: criteria.filter((c) => c.score >= 8).map((c) => c.label),
    weaknesses: criteria.filter((c) => c.score <= 5).map((c) => c.label),
  }

  logDebug("[analytics]", "Score distribution", { mean: distribution.mean, median: distribution.median, stdDev: distribution.stdDev, min, max })

  return distribution
}

/**
 * Improvement potential calculator
 */
export interface ImprovementPotential {
  quickWinsTotal: number
  totalPotential: number
  estimatedScoreIncrease: number
  quickWinCriteria: string[]
}

export function calculateImprovementPotential(
  criteria: EnhancedEvaluateResumeResponseCriterion[]
): ImprovementPotential {
  // Low-hanging fruit: low scores with high weight
  const lowHangingFruit = criteria.filter((c) => c.score <= 6 && (c.id === "achievement_impact" || c.id === "quantification_metrics" || c.id === "skills_relevance"))

  const quickWinsTotal = lowHangingFruit.reduce((acc, c) => {
    const weight = getCriterionWeight(c.id)
    return acc + weight
  }, 0)

  // Assume improving low scores to 8/10
  const potentialIncrease = lowHangingFruit.reduce((acc, c) => {
    const weight = getCriterionWeight(c.id)
    const scoreGap = 8 - c.score
    return acc + (scoreGap / 10) * weight
  }, 0)

  const result = {
    quickWinsTotal: Math.round(quickWinsTotal),
    totalPotential: Math.round(quickWinsTotal),
    estimatedScoreIncrease: Math.round(potentialIncrease),
    quickWinCriteria: lowHangingFruit.map((c) => c.label),
  }

  logDebug("[analytics]", "Improvement potential", { estimatedIncrease: result.estimatedScoreIncrease, quickWinCount: result.quickWinCriteria.length })

  return result
}

// Helper to get criterion weight (simplified - should match the actual weights)
function getCriterionWeight(id: string): number {
  const weights: Record<string, number> = {
    format_readability: 10,
    structure_sections: 10,
    achievement_impact: 12,
    quantification_metrics: 10,
    skills_relevance: 12,
    tailoring: 10,
    ats_optimization: 8,
    clarity_conciseness: 10,
    consistency_grammar: 9,
    professional_brand: 9,
  }
  return weights[id] || 10
}

/**
 * Priority scoring for improvements
 */
export interface PrioritizedImprovement {
  criterion: EnhancedEvaluateResumeResponseCriterion
  priorityScore: number
  effort: "low" | "medium" | "high"
  impact: "high" | "medium" | "low"
}

export function prioritizeImprovements(
  criteria: EnhancedEvaluateResumeResponseCriterion[]
): PrioritizedImprovement[] {
  return criteria
    .filter((c) => c.score < 8)
	    .map((c) => {
	      const scoreGap = 10 - c.score
	      const weight = getCriterionWeight(c.id)
	      const priorityScore = scoreGap * weight

	      // Estimate effort based on criterion type
	      const effort = estimateEffort(c.id)
	      const impact: PrioritizedImprovement["impact"] =
	        priorityScore > 50 ? "high" : priorityScore > 25 ? "medium" : "low"

      return {
        criterion: c,
        priorityScore: Math.round(priorityScore),
        effort,
        impact,
      }
    })
    .sort((a, b) => b.priorityScore - a.priorityScore)
}

function estimateEffort(id: string): "low" | "medium" | "high" {
  const lowEffort = ["consistency_grammar", "clarity_conciseness", "format_readability"]
  const highEffort = ["achievement_impact", "quantification_metrics", "skills_relevance"]

  if (lowEffort.includes(id)) return "low"
  if (highEffort.includes(id)) return "high"
  return "medium"
}

/**
 * Readiness level calculation (fallback if not provided by API)
 */
export type ReadinessLevel = "not-ready" | "needs-work" | "good" | "excellent"

export function calculateReadinessLevel(response: EnhancedEvaluateResumeResponse): ReadinessLevel {
  const { overallScore, criteria, atsScore } = response

  // Critical failure conditions
  const hasCriticalIssues = criteria.some(
    (c) => c.score <= 4 && getCriterionWeight(c.id) >= 12
  )
  const lowATSScore = atsScore < 60

  if (hasCriticalIssues || lowATSScore) return "not-ready"
  if (overallScore < 60) return "needs-work"
  if (overallScore < 80) return "good"
  return "excellent"
}

/**
 * Percentile estimation (simplified - would need real data for accuracy)
 */
export function estimatePercentile(score: number): number {
  // Simplified bell curve approximation
  if (score >= 90) return 95
  if (score >= 80) return 80
  if (score >= 70) return 60
  if (score >= 60) return 40
  if (score >= 50) return 25
  return 10
}

/**
 * Get CSS color class for performance band
 */
export function getPerformanceColorClass(band: PerformanceBand["level"]): string {
  switch (band) {
    case "excellent":
      return "text-blue-600 dark:text-blue-400"
    case "good":
      return "text-green-600 dark:text-green-400"
    case "fair":
      return "text-yellow-600 dark:text-yellow-400"
    case "needs-work":
      return "text-red-600 dark:text-red-400"
  }
}

/**
 * Get background color class for performance band
 */
export function getPerformanceBgClass(band: PerformanceBand["level"]): string {
  switch (band) {
    case "excellent":
      return "bg-blue-500/10"
    case "good":
      return "bg-green-500/10"
    case "fair":
      return "bg-yellow-500/10"
    case "needs-work":
      return "bg-red-500/10"
  }
}
