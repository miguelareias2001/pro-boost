import type { EnhancedEvaluateResumeResponse } from "@/lib/types"

/**
 * Summary of evaluation insights to pass to generation AI
 * Extracts only the most important information to avoid overwhelming the prompt
 */
export interface EvaluationSummary {
  overallScore: number
  readinessLevel: string
  topWeaknesses: string[] // 3-5 lowest scoring criteria labels
  topStrengths: string[] // 2-3 highest scoring criteria labels
  missingKeywords: string[]
  redFlags: string[]
  targetRole?: string
  seniority?: string
  jobDescription?: string
  roleAlignment?: number
  sourceResumeText?: string
}

export interface EvaluationSummaryContext {
  targetRole?: string
  seniority?: string
  jobDescription?: string
  sourceResumeText?: string
}

/**
 * Extract key insights from evaluation response for generation
 */
export function createEvaluationSummary(response: EnhancedEvaluateResumeResponse, context: EvaluationSummaryContext = {}): EvaluationSummary {
  // Sort criteria by score to find weaknesses and strengths
  const sortedCriteria = [...response.criteria].sort((a, b) => a.score - b.score)

  // Top 3-5 weaknesses (lowest scoring criteria)
  const topWeaknesses = sortedCriteria
    .slice(0, 5)
    .filter((c) => c.score < 8)
    .map((c) => c.label)

  // Top 2-3 strengths (highest scoring criteria)
  const topStrengths = sortedCriteria
    .slice(-3)
    .reverse()
    .filter((c) => c.score >= 7)
    .map((c) => c.label)

  // Limit missing keywords to top 10 most important
  const missingKeywords = response.keywordMatch?.missing.slice(0, 10) || []

  // Red flags (critical issues)
  const redFlags = response.redFlags?.slice(0, 5) || []

  return {
    overallScore: response.overallScore,
    readinessLevel: response.readinessLevel,
    topWeaknesses,
    topStrengths,
    missingKeywords,
    redFlags,
    roleAlignment: response.roleAlignment,
    targetRole: context.targetRole ?? response.targetRole,
    seniority: context.seniority ?? response.seniority,
    sourceResumeText: context.sourceResumeText ?? response.sourceResumeText,
    jobDescription: context.jobDescription ?? response.jobDescription,
  }
}

/**
 * Session storage key for evaluation summary
 */
export const EVALUATION_SUMMARY_STORAGE_KEY = "evaluation_summary"

/**
 * Save evaluation summary to sessionStorage
 */
export function saveEvaluationSummary(summary: EvaluationSummary): void {
  if (typeof window !== "undefined") {
    sessionStorage.setItem(EVALUATION_SUMMARY_STORAGE_KEY, JSON.stringify(summary))
  }
}

/**
 * Load and clear evaluation summary from sessionStorage
 */
export function loadEvaluationSummary(): EvaluationSummary | null {
  if (typeof window === "undefined") return null

  const stored = sessionStorage.getItem(EVALUATION_SUMMARY_STORAGE_KEY)
  if (!stored) return null

  // Clear after reading to avoid stale data
  sessionStorage.removeItem(EVALUATION_SUMMARY_STORAGE_KEY)

  try {
    return JSON.parse(stored) as EvaluationSummary
  } catch {
    return null
  }
}

/**
 * Check if user came from evaluation flow
 */
export function hasEvaluationContext(): boolean {
  if (typeof window === "undefined") return false
  return sessionStorage.getItem(EVALUATION_SUMMARY_STORAGE_KEY) !== null
}
