import { createEvaluationSummary, type EvaluationSummary } from "@/lib/evaluate/summary"
import type { EnhancedEvaluateResumeResponse, FormData, ResumeWorkflowAttempt, ResumeWorkflowResponse } from "@/lib/types"
import { RESUME_IMPROVEMENT_MAX_ITERATIONS, RESUME_IMPROVEMENT_TARGET_SCORE } from "@/lib/workflow/resume-improvement"
import type { ResumeGenerationInput } from "@/lib/workflow/resume-generation"
import { logInfo, logWarn } from "@/lib/logger"

export interface ResumeWorkflowDependencies {
  evaluate: (resumeText: string, context: EvaluationSummary) => Promise<EnhancedEvaluateResumeResponse>
  generate: (input: ResumeGenerationInput) => Promise<string>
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
  dependencies?: Partial<ResumeWorkflowDependencies>
}

export async function runResumeImprovementWorkflow({
  formData,
  evaluationContext,
  targetScore = RESUME_IMPROVEMENT_TARGET_SCORE,
  maxIterations = RESUME_IMPROVEMENT_MAX_ITERATIONS,
  language,
  dependencies,
}: RunResumeWorkflowInput): Promise<ResumeWorkflowResponse> {
  const sourceResumeText = evaluationContext.sourceResumeText?.trim()
  if (!sourceResumeText) {
    throw new Error("Original resume text is required to run the improvement workflow")
  }

  logInfo("[resume-workflow]", "Workflow starting", { targetScore, maxIterations })

  const resolvedDependencies: ResumeWorkflowDependencies = {
    evaluate: async (resumeText, context) => {
      const { evaluateResumeText } = await import("@/lib/evaluate/engine")
      const evaluation = await evaluateResumeText({
        resumeText,
        jobDescription: context.jobDescription,
        targetRole: context.targetRole,
        seniority: context.seniority as "junior" | "mid" | "senior" | "lead" | undefined,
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
  let bestScore = -1
  let bestIteration = 0
  let bestHtml = ""
  let bestEvaluation: EnhancedEvaluateResumeResponse | null = null

  for (let iteration = 0; iteration < maxIterations; iteration += 1) {
    const evaluation = await resolvedDependencies.evaluate(currentResumeText, currentContext)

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

    // Track best result across all iterations
    if (evaluation.overallScore > bestScore) {
      bestScore = evaluation.overallScore
      bestIteration = iteration
      bestEvaluation = evaluation
    }

    if (evaluation.overallScore >= targetScore) {
      state.currentHtml = await resolvedDependencies.generate({
        formData,
        evaluationContext: summary,
        iteration,
        maxIterations,
        language,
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

    state.currentHtml = await resolvedDependencies.generate({
      formData,
      evaluationContext: summary,
      iteration: iteration + 1,
      maxIterations,
      language,
    })
    currentResumeText = extractVisibleText(state.currentHtml)
    currentContext = summary

    // Regression protection: if score dropped, revert to best previous content
    if (iteration > 0 && evaluation.overallScore < bestScore) {
      logWarn("[resume-workflow]", "Score regression detected — reverting to best iteration", {
        currentScore: evaluation.overallScore,
        bestScore,
        bestIteration,
      })
      currentResumeText = extractVisibleText(bestHtml || state.currentHtml)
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
  }

  // Instead of throwing, return the best result achieved
  if (!bestEvaluation) {
    throw new Error("Resume workflow failed before any evaluation attempt completed")
  }

  // If the best iteration was the last one that generated HTML, use that
  // Otherwise generate one final version targeting the best evaluation
  const finalHtml = bestHtml || state.currentHtml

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
