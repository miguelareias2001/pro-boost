import type { EnhancedEvaluateResumeResponse, RoadmapAction } from "@/lib/types"

export interface CriterionFeedback {
  id: string
  label: string
  score: number
  priority: "high" | "medium" | "low"
  feedback: string
  subDimensions: Array<{
    id: string
    label: string
    score: number
    feedback: string
  }>
}

export interface EvaluationSummary {
  overallScore: number
  readinessLevel: string
  detectedLanguage?: string
  atsScore: number
  topWeaknesses: string[]
  topStrengths: string[]
  weakCriteria: CriterionFeedback[]
  strongCriteria: CriterionFeedback[]
  missingKeywords: string[]
  redFlags: string[]
  atsTips: string[]
  improvementRoadmap: RoadmapAction[]
  improvements: string[]
  quickWins: string[]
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

function mapCriterionFeedback(c: {
  id: string; label: string; score: number; priority?: string
  feedback?: string; subDimensions?: Array<{ id: string; label: string; score: number; feedback: string }>
}): CriterionFeedback {
  return {
    id: c.id,
    label: c.label,
    score: c.score,
    priority: (c.priority as "high" | "medium" | "low") || "medium",
    feedback: c.feedback || "",
    subDimensions: (c.subDimensions || []).map((sd) => ({
      id: sd.id,
      label: sd.label,
      score: sd.score,
      feedback: sd.feedback,
    })),
  }
}

export function createEvaluationSummary(response: EnhancedEvaluateResumeResponse, context: EvaluationSummaryContext = {}): EvaluationSummary {
  const sortedCriteria = [...response.criteria].sort((a, b) => a.score - b.score)

  const topWeaknesses = sortedCriteria
    .slice(0, 5)
    .filter((c) => c.score < 8)
    .map((c) => c.label)

  const topStrengths = sortedCriteria
    .slice(-3)
    .reverse()
    .filter((c) => c.score >= 7)
    .map((c) => c.label)

  const weakCriteria = sortedCriteria
    .filter((c) => c.score < 8 || c.priority === "high")
    .slice(0, 5)
    .map(mapCriterionFeedback)

  const strongCriteria = sortedCriteria
    .slice(-3)
    .reverse()
    .filter((c) => c.score >= 7)
    .map(mapCriterionFeedback)

  return {
    overallScore: response.overallScore,
    readinessLevel: response.readinessLevel,
    detectedLanguage: response.detectedLanguage || "en",
    atsScore: response.atsScore || 0,
    topWeaknesses,
    topStrengths,
    weakCriteria,
    strongCriteria,
    missingKeywords: response.keywordMatch?.missing.slice(0, 10) || [],
    redFlags: response.redFlags?.slice(0, 5) || [],
    atsTips: response.atsTips?.slice(0, 8) || [],
    improvementRoadmap: response.improvementRoadmap?.slice(0, 6) || [],
    improvements: response.improvements?.slice(0, 6) || [],
    quickWins: response.quickWins?.slice(0, 5) || [],
    roleAlignment: response.roleAlignment,
    targetRole: context.targetRole ?? response.targetRole,
    seniority: context.seniority ?? response.seniority,
    sourceResumeText: context.sourceResumeText ?? response.sourceResumeText,
    jobDescription: context.jobDescription ?? response.jobDescription,
  }
}

export const EVALUATION_SUMMARY_STORAGE_KEY = "evaluation_summary"

export function saveEvaluationSummary(summary: EvaluationSummary): void {
  if (typeof window !== "undefined") {
    sessionStorage.setItem(EVALUATION_SUMMARY_STORAGE_KEY, JSON.stringify(summary))
  }
}

// Deliberately NON-destructive. This used to remove the entry on read ("one-time
// consumption") when /generate was the only reader. The mandatory /form step made the
// summary a multi-page contract — /form reads it to run the improve step, then /generate
// reads it again — so a destructive read left /generate without a job description and the
// server correctly refused with a 400. Staleness is handled by /evaluate overwriting the
// entry on every new evaluation, and sessionStorage dies with the tab.
export function loadEvaluationSummary(): EvaluationSummary | null {
  if (typeof window === "undefined") return null

  const stored = sessionStorage.getItem(EVALUATION_SUMMARY_STORAGE_KEY)
  if (!stored) return null

  try {
    return JSON.parse(stored) as EvaluationSummary
  } catch {
    return null
  }
}

export function hasEvaluationContext(): boolean {
  if (typeof window === "undefined") return false
  return sessionStorage.getItem(EVALUATION_SUMMARY_STORAGE_KEY) !== null
}
