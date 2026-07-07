import type { EvaluationSummary } from "@/lib/evaluate/summary"
import type { ReadinessLevel } from "@/lib/types"
import { logDebug, logInfo, logWarn } from "@/lib/logger"

// Cost control: each iteration fires ~3 LLM calls (evaluate + improve + generate).
// Target 85 was unreachable for most real CVs, so the loop burned all iterations every
// run. Lowered target to 78 and cap to 2 — gain after iter 1 is marginal (~85% cost cut).
export const RESUME_IMPROVEMENT_TARGET_SCORE = 78
export const RESUME_IMPROVEMENT_MAX_ITERATIONS = 2

/**
 * Minimum score improvement between iterations to continue.
 * If the delta is below this threshold, we stop early (diminishing returns).
 */
export const RESUME_IMPROVEMENT_MIN_DELTA = 2

/**
 * Score threshold above which the iterative improvement workflow is skipped.
 * Resumes scoring at or above this value get a single improvement pass only
 * (content-improver → format, no re-evaluation loop). Intentionally lowered
 * from 82 to 75: resumes in the 75-81 range get a fast but good-quality
 * two-step pass instead of burning multiple LLM calls on diminishing returns.
 */
export const RESUME_IMPROVEMENT_FAST_PATH_THRESHOLD = 75

export interface ResumeImprovementAttempt {
  iteration: number
  score: number
  readinessLevel: ReadinessLevel | "unknown"
  summary: string
}

export interface ResumeImprovementPlan {
  attempts: ResumeImprovementAttempt[]
  finalScore: number
  reachedTarget: boolean
  maxIterations: number
  targetScore: number
}

export interface ResumeImprovementLoopInput {
  initialScore: number
  improvementScores: number[]
  readinessLevels?: Array<ReadinessLevel | "unknown">
  summaries?: string[]
  targetScore?: number
  maxIterations?: number
}

export function buildResumeImprovementPlan({
  initialScore,
  improvementScores,
  readinessLevels = [],
  summaries = [],
  targetScore = RESUME_IMPROVEMENT_TARGET_SCORE,
  maxIterations = RESUME_IMPROVEMENT_MAX_ITERATIONS,
}: ResumeImprovementLoopInput): ResumeImprovementPlan {
  logDebug("[resume-improvement]", "Building improvement plan", { initialScore, targetScore, maxIterations, improvementCount: improvementScores.length })

  if (!Number.isFinite(initialScore)) {
    throw new Error("Initial score must be a finite number")
  }

  if (targetScore < 0 || targetScore > 100) {
    throw new Error("Target score must be between 0 and 100")
  }

  if (maxIterations < 1) {
    throw new Error("Maximum iterations must be at least 1")
  }

  const attempts: ResumeImprovementAttempt[] = [{
    iteration: 0,
    score: normalizeScore(initialScore),
    readinessLevel: readinessLevels[0] ?? "unknown",
    summary: summaries[0] ?? "Initial evaluation",
  }]

  let finalScore = attempts[0].score

  for (let index = 0; index < Math.min(improvementScores.length, maxIterations - 1); index += 1) {
    const iteration = index + 1
    const score = normalizeScore(improvementScores[index])
    const readinessLevel = readinessLevels[iteration] ?? "unknown"
    const summary = summaries[iteration] ?? `Improved resume attempt ${iteration}`

    attempts.push({ iteration, score, readinessLevel, summary })
    finalScore = score

    if (score >= targetScore) {
      logInfo("[resume-improvement]", "Target reached", { finalScore: score, iterations: iteration + 1 })
      return {
        attempts,
        finalScore,
        reachedTarget: true,
        maxIterations,
        targetScore,
      }
    }
  }

  const reachedTarget = finalScore >= targetScore
  if (!reachedTarget) {
    logWarn("[resume-improvement]", "Target not reached", { finalScore, targetScore, attempts: attempts.length })
  }

  return {
    attempts,
    finalScore,
    reachedTarget,
    maxIterations,
    targetScore,
  }
}

export function formatImprovementFailureMessage(plan: ResumeImprovementPlan): string {
  return `Unable to reach ${plan.targetScore}+ after ${plan.attempts.length} evaluation${plan.attempts.length === 1 ? "" : "s"}. Best score: ${plan.finalScore}/100.`
}

export function summarizeAttemptedResumes(attempts: ResumeImprovementPlan["attempts"]): string {
  return attempts
    .map((attempt) => `Attempt ${attempt.iteration}: ${attempt.score}/100 (${attempt.readinessLevel})`)
    .join("\n")
}

export function buildLoopProgressSummary(summary: EvaluationSummary, attempt: ResumeImprovementAttempt): string {
  return `Iteration ${attempt.iteration}: ${attempt.score}/100 — ${summary.topWeaknesses.slice(0, 3).join(", ")}`
}

function normalizeScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)))
}
