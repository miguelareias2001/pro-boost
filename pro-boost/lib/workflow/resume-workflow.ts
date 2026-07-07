import { createEvaluationSummary, type EvaluationSummary } from "@/lib/evaluate/summary"
import type { EnhancedEvaluateResumeResponse, FormData, ResumeWorkflowAttempt, ResumeWorkflowResponse } from "@/lib/types"
import { RESUME_IMPROVEMENT_MAX_ITERATIONS, RESUME_IMPROVEMENT_MIN_DELTA, RESUME_IMPROVEMENT_TARGET_SCORE } from "@/lib/workflow/resume-improvement"
import type { ResumeGenerationInput } from "@/lib/workflow/resume-generation"
import { improveResumeContent } from "@/lib/workflow/content-improver"
import { detectFormatMetadata } from "@/lib/workflow/shared-templates"
import { logInfo, logWarn } from "@/lib/logger"

/** Points within target score to consider "near target" for early-stop diminishing-returns check */
const PROXIMITY_TO_TARGET_BAND = 15

/**
 * Shared helper: run content-improvement → HTML generation with catch-fallback.
 * Eliminates the triple copy-paste across early-stop / target-reached / loop-continue paths.
 */
async function improveThenGenerate(
  deps: ResumeWorkflowDependencies,
  params: {
    formData: FormData
    evaluationContext: EvaluationSummary
    iteration: number
    maxIterations: number
    language: string | undefined
    preferredStyle?: string
    photoDataUri?: string
    logLabel: string
  },
): Promise<string> {
  let improvedContent: import("./content-improver").ImprovedContent | undefined
  if (deps.improveContent) {
    improvedContent = await deps.improveContent({
      formData: params.formData,
      evaluationContext: params.evaluationContext,
      iteration: params.iteration,
      maxIterations: params.maxIterations,
      language: params.language,
    }).catch((err) => {
      logWarn("[resume-workflow]", `Content improvement failed${params.logLabel ? ` ${params.logLabel}` : ""}`, { error: err instanceof Error ? err.message : String(err), fallbackMode: true })
      return undefined
    })
  } else {
    improvedContent = await improveResumeContent({
      formData: params.formData,
      evaluationContext: params.evaluationContext,
      iteration: params.iteration,
      maxIterations: params.maxIterations,
      language: params.language,
    }).catch((err) => {
      logWarn("[resume-workflow]", `Content improvement failed${params.logLabel ? ` ${params.logLabel}` : ""}`, { error: err instanceof Error ? err.message : String(err), fallbackMode: true })
      return undefined
    })
  }

  return deps.generate({
    formData: params.formData,
    evaluationContext: params.evaluationContext,
    iteration: params.iteration,
    maxIterations: params.maxIterations,
    language: params.language,
    improvedContent: improvedContent ?? undefined,
    preferredStyle: params.preferredStyle,
    photoDataUri: params.photoDataUri,
  })
}

export interface ResumeWorkflowDependencies {
  evaluate: (resumeText: string, context: EvaluationSummary, formatMetadata?: string) => Promise<EnhancedEvaluateResumeResponse>
  generate: (input: ResumeGenerationInput) => Promise<string>
  improveContent?: (input: import("./content-improver").ContentImproverInput) => Promise<import("./content-improver").ImprovedContent | undefined>
}

interface WorkflowState {
  attempts: ResumeWorkflowAttempt[]
  currentHtml: string
}

export interface RunResumeWorkflowInput {
  formData: FormData
  evaluationContext: EvaluationSummary
  targetScore?: number
  maxIterations?: number
  language?: string
  photoDataUri?: string
  /** User-selected template preset (modern|classic|minimal|corporate|vibrant) */
  preferredStyle?: string
  dependencies?: Partial<ResumeWorkflowDependencies>
}

export async function runResumeImprovementWorkflow({
  formData,
  evaluationContext,
  targetScore = RESUME_IMPROVEMENT_TARGET_SCORE,
  maxIterations = RESUME_IMPROVEMENT_MAX_ITERATIONS,
  language,
  photoDataUri,
  preferredStyle,
  dependencies,
}: RunResumeWorkflowInput): Promise<ResumeWorkflowResponse> {
  const sourceResumeText = evaluationContext.sourceResumeText?.trim()
  if (!sourceResumeText) {
    throw new Error("Original resume text is required to run the improvement workflow")
  }

  logInfo("[resume-workflow]", "Workflow starting", { targetScore, maxIterations })

  const resolvedDependencies: ResumeWorkflowDependencies = {
    evaluate: async (resumeText, context, formatMetadata) => {
      const { evaluateResumeText } = await import("@/lib/evaluate/engine")
      const evaluation = await evaluateResumeText({
        resumeText,
        jobDescription: context.jobDescription,
        targetRole: context.targetRole,
        seniority: context.seniority as "junior" | "mid" | "senior" | "lead" | undefined,
        formatMetadata,
      })

      return evaluation.response
    },
    generate: async (input) => {
      const { generateResumeHtml } = await import("@/lib/workflow/resume-generation")
      return generateResumeHtml(input)
    },
    ...(dependencies ?? {}),
  }

  const state: WorkflowState = {
    attempts: [],
    currentHtml: "",
  }
  let currentResumeText = sourceResumeText
  let currentContext = evaluationContext
  let currentFormatMetadata: string | undefined = undefined
  // Seed with the user's template choice (modern|classic|minimal|corporate|vibrant).
  // Without this, the first generation falls back to the model's default style
  // and the user-selected preset is ignored until a later iteration.
  let currentStyle: string | undefined = preferredStyle
  let bestScore = -1
  let bestIteration = 0
  let bestHtml = ""
  let bestResumeText = sourceResumeText
  let bestEvaluation: EnhancedEvaluateResumeResponse | null = null

  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
   try {
    const evaluation = await resolvedDependencies.evaluate(currentResumeText, currentContext, currentFormatMetadata)

    const summary = createEvaluationSummary(evaluation, {
      jobDescription: currentContext.jobDescription,
      targetRole: currentContext.targetRole,
      seniority: currentContext.seniority,
      sourceResumeText: currentResumeText,
    })

    state.attempts.push({
      iteration,
      score: evaluation.overallScore,
      readinessLevel: evaluation.readinessLevel,
      summary: evaluation.summary,
    })

    logInfo("[resume-workflow]", "Iteration complete", { iteration, score: evaluation.overallScore, readinessLevel: evaluation.readinessLevel })

    // Early-stop: if score improvement is below minimum delta AND near the target, diminishing returns
    // NOTE: bestScore update happens AFTER this check — we compare against the PREVIOUS best
    // to detect diminishing returns. Require at least 2 iterations to avoid premature stop on first no-improvement.
    // "at least 2 iterations" = iteration index >= 1. With maxIterations capped at 2 the previous
    // `>= 2` guard could never be true, leaving this whole branch dead — corrected here.
    if (iteration >= 1 && bestScore > 0 && evaluation.overallScore >= (targetScore - PROXIMITY_TO_TARGET_BAND)) {
      const delta = evaluation.overallScore - bestScore
      if (delta >= 0 && delta < RESUME_IMPROVEMENT_MIN_DELTA) {
        logInfo("[resume-workflow]", "Diminishing returns — score delta below minimum", { delta, minDelta: RESUME_IMPROVEMENT_MIN_DELTA, iteration })
        // Still generate final HTML from best evaluation, then stop
        const bestSummary = createEvaluationSummary(bestEvaluation!, {
          jobDescription: currentContext.jobDescription,
          targetRole: currentContext.targetRole,
          seniority: currentContext.seniority,
          sourceResumeText: bestResumeText,
        })

        state.currentHtml = await improveThenGenerate(resolvedDependencies, {
          formData,
          evaluationContext: bestSummary,
          iteration,
          maxIterations,
          language,
          preferredStyle: currentStyle,
          photoDataUri,
          logLabel: "in early-stop path",
        })

        return buildWorkflowResponse({
          content: state.currentHtml,
          finalEvaluation: bestEvaluation!,
          attempts: state.attempts,
          reachedTarget: bestScore >= targetScore,
          targetScore,
          maxIterations,
          winningIteration: bestIteration,
        })
      }
    }

    // Track best result across all iterations
    if (evaluation.overallScore > bestScore) {
      bestScore = evaluation.overallScore
      bestIteration = iteration
      bestEvaluation = evaluation
      bestResumeText = currentResumeText
    }

    if (evaluation.overallScore >= targetScore) {
      // Target reached — still run content improvement for better output quality
      state.currentHtml = await improveThenGenerate(resolvedDependencies, {
        formData,
        evaluationContext: summary,
        iteration,
        maxIterations,
        language,
        preferredStyle: currentStyle,
        photoDataUri,
        logLabel: "— falling back to direct generation",
      })
      logInfo("[resume-workflow]", "Workflow complete — target reached", { reachedTarget: true, bestScore: evaluation.overallScore, iterationsUsed: iteration + 1 })

      return buildWorkflowResponse({
        content: state.currentHtml,
        finalEvaluation: evaluation,
        attempts: state.attempts,
        reachedTarget: true,
        targetScore,
        maxIterations,
        winningIteration: iteration,
      })
    }

    if (iteration === maxIterations - 1) {
      break
    }

    // Improve content first, then format into HTML (two-step pipeline)
    state.currentHtml = await improveThenGenerate(resolvedDependencies, {
      formData,
      evaluationContext: summary,
      iteration: iteration + 1,
      maxIterations,
      language,
      preferredStyle: currentStyle,
      photoDataUri,
      logLabel: "— falling back to direct generation",
    })

    // Guard: if AI returned empty/malformed HTML, stop iterating to prevent cascade
    if (!state.currentHtml || state.currentHtml.length < 50) {
      logWarn("[resume-workflow]", "AI returned empty/malformed HTML — stopping iteration", { iteration, htmlLength: state.currentHtml?.length ?? 0 })
      break
    }

    currentResumeText = extractVisibleText(state.currentHtml)
    const formatResult = detectFormatMetadata(state.currentHtml)
    currentFormatMetadata = formatResult.metadata
    currentStyle = formatResult.style ?? currentStyle
    currentContext = summary

    // Regression protection: if score dropped, revert to best previous content
    if (iteration > 0 && evaluation.overallScore < bestScore) {
      logWarn("[resume-workflow]", "Score regression detected — reverting to best iteration", {
        currentScore: evaluation.overallScore,
        bestScore,
        bestIteration,
      })
      currentResumeText = extractVisibleText(bestHtml || state.currentHtml)
      const regressedFormatResult = detectFormatMetadata(bestHtml || state.currentHtml)
      currentFormatMetadata = regressedFormatResult.metadata
      currentStyle = regressedFormatResult.style ?? currentStyle
      currentContext = createEvaluationSummary(bestEvaluation!, {
        jobDescription: currentContext.jobDescription,
        targetRole: currentContext.targetRole,
        seniority: currentContext.seniority,
        sourceResumeText: currentResumeText,
      })
    }

    // Track the HTML from the best iteration
    if (bestIteration === iteration) {
      bestHtml = state.currentHtml
    }
   } catch (iterationError) {
      // Transient AI/provider failure mid-loop (e.g. an upstream 502). If we already produced
      // at least one evaluated result, stop iterating and return the best one we have instead
      // of discarding a perfectly good resume. Only propagate if nothing has succeeded yet.
      if (!bestEvaluation) throw iterationError
      logWarn("[resume-workflow]", "Iteration failed — returning best result so far", {
        iteration,
        bestScore,
        bestIteration,
        error: iterationError instanceof Error ? iterationError.message : String(iterationError),
      })
      break
   }
  }

  // Instead of throwing, return the best result achieved
  if (!bestEvaluation) {
    throw new Error("Resume workflow failed before any evaluation attempt completed")
  }

  // If the best iteration was the last one that generated HTML, use that
  // Otherwise generate one final version targeting the best evaluation
  let finalHtml = bestHtml || state.currentHtml

  // Edge case: if bestHtml is empty (e.g., maxIterations=1 where the loop
  // breaks before bestHtml is set), generate HTML for the best evaluation
  if (!finalHtml && bestEvaluation) {
    const bestSummary = createEvaluationSummary(bestEvaluation, {
      jobDescription: currentContext.jobDescription,
      targetRole: currentContext.targetRole,
      seniority: currentContext.seniority,
      sourceResumeText: bestResumeText,
    })
    finalHtml = await improveThenGenerate(resolvedDependencies, {
      formData,
      evaluationContext: bestSummary,
      iteration: bestIteration,
      maxIterations,
      language,
      preferredStyle: currentStyle,
      photoDataUri,
      logLabel: "— post-loop fallback for empty bestHtml",
    })
  }

  logWarn("[resume-workflow]", "Target score not reached", { targetScore, bestScore, bestIteration, totalAttempts: state.attempts.length })

  logInfo("[resume-workflow]", "Workflow complete — best effort", { reachedTarget: false, bestScore, iterationsUsed: state.attempts.length })

  return buildWorkflowResponse({
    content: finalHtml,
    finalEvaluation: bestEvaluation,
    attempts: state.attempts,
    reachedTarget: false,
    targetScore,
    maxIterations,
    winningIteration: bestIteration,
  })
}

function buildWorkflowResponse({
  content,
  finalEvaluation,
  attempts,
  reachedTarget,
  targetScore,
  maxIterations,
  winningIteration,
}: {
  content: string
  finalEvaluation: EnhancedEvaluateResumeResponse
  attempts: ResumeWorkflowAttempt[]
  reachedTarget: boolean
  targetScore: number
  maxIterations: number
  winningIteration: number
}): ResumeWorkflowResponse {
  return {
    content,
    type: "resume",
    variation: 1,
    finalEvaluation,
    attempts,
    reachedTarget,
    targetScore,
    maxIterations,
    winningIteration,
  }
}

function extractVisibleText(html: string): string {
  return html
    // Remove style and script blocks entirely
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    // Convert block elements to newlines for structure preservation
    .replace(/<\/(p|div|h[1-6]|li|tr|br|hr|blockquote)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    // Convert list items to bullet points
    .replace(/<li[^>]*>/gi, "• ")
    // Add spacing around table cells
    .replace(/<\/td>|<\/th>/gi, " | ")
    .replace(/<\/tr>/gi, "\n")
    // Remove all remaining tags
    .replace(/<[^>]+>/g, "")
    // Decode HTML entities
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/gi, (_, code) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-fA-F]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    // Clean up whitespace while preserving line breaks
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}
