/**
 * Resume generation workflow: improve → render → (optional) re-evaluate.
 *
 * This was an iterative loop — evaluate, improve, generate, re-evaluate, revert on
 * regression, up to two full rounds. That design existed because generation was an LLM call
 * whose output quality varied per run, so the loop was buying a second lottery ticket. With
 * rendering deterministic, a second round can only change the content, and the content step
 * already receives the full evaluation feedback on its first pass. The loop's remaining
 * machinery — regression revert, best-result tracking, diminishing-returns early stop,
 * re-extracting resume text out of generated HTML — was all in service of comparing runs that
 * are no longer meaningfully different.
 *
 * What survives is the part users actually see: one score before, one score after.
 */

import type { EvaluationSummary } from "@/lib/evaluate/summary"
import type { EnhancedEvaluateResumeResponse, FormData, ReadinessLevel, ResumeWorkflowResponse } from "@/lib/types"
import type { ResumeGenerationInput } from "@/lib/workflow/resume-generation"
import { improveResumeContent } from "@/lib/workflow/content-improver"
import { logInfo, logWarn } from "@/lib/logger"

/** Score the "after" card celebrates reaching. Reporting only — nothing loops on it. */
export const RESUME_TARGET_SCORE = 78

// EvaluationSummary types readinessLevel as a bare string (it round-trips through JSON in
// localStorage), so it has to be narrowed before it can re-enter a typed response.
const READINESS_LEVELS: ReadinessLevel[] = ["not-ready", "needs-work", "good", "excellent"]

function toReadinessLevel(value: string | undefined): ReadinessLevel | "unknown" {
  return READINESS_LEVELS.includes(value as ReadinessLevel) ? (value as ReadinessLevel) : "unknown"
}

export interface ResumeWorkflowDependencies {
  evaluate: (resumeText: string, context: EvaluationSummary, formatMetadata?: string) => Promise<EnhancedEvaluateResumeResponse>
  generate: (input: ResumeGenerationInput) => Promise<string>
  improveContent?: (input: import("./content-improver").ContentImproverInput) => Promise<import("./content-improver").ImprovedContent | undefined>
}

export interface RunResumeWorkflowInput {
  formData: FormData
  evaluationContext: EvaluationSummary
  targetScore?: number
  language?: string
  /** User-selected template preset (modern|classic|minimal|corporate|vibrant) */
  preferredStyle?: string
  /** Content already improved (and gap-filled) in the /form review step. When present the
   *  improve call is skipped entirely — the improve step runs at most once per resume. */
  improvedContent?: import("./content-improver").ImprovedContent
  dependencies?: Partial<ResumeWorkflowDependencies>
}

export async function runResumeImprovementWorkflow({
  formData,
  evaluationContext,
  targetScore = RESUME_TARGET_SCORE,
  language,
  preferredStyle,
  improvedContent: providedContent,
  dependencies,
}: RunResumeWorkflowInput): Promise<ResumeWorkflowResponse> {
  const sourceResumeText = evaluationContext.sourceResumeText?.trim()
  if (!sourceResumeText) {
    throw new Error("Original resume text is required to run the improvement workflow")
  }

  const deps: ResumeWorkflowDependencies = {
    evaluate: async (resumeText, context) => {
      const { evaluateResumeText } = await import("@/lib/evaluate/engine")
      const evaluation = await evaluateResumeText({
        resumeText,
        jobDescription: context.jobDescription,
        targetRole: context.targetRole,
        seniority: context.seniority as "junior" | "mid" | "senior" | "lead" | undefined,
        // The rescore is a free by-product of a generation the user already paid for. It must
        // not enter the shared cache, or a later paid re-evaluation would hit it and the
        // credit check would be bypassed.
        skipCache: true,
      })
      return evaluation.response
    },
    generate: async (input) => {
      const { generateResumeHtml } = await import("@/lib/workflow/resume-generation")
      return generateResumeHtml(input)
    },
    ...(dependencies ?? {}),
  }

  const initialScore = evaluationContext.overallScore ?? 0
  logInfo("[resume-workflow]", "Workflow starting", { initialScore, targetScore })

  const improveContent = deps.improveContent ?? improveResumeContent
  const improvedContent = providedContent ?? await improveContent({
    formData,
    evaluationContext,
    iteration: 0,
    maxIterations: 1,
    language,
  }).catch((error) => {
    // Rendering from the raw form data still produces a valid resume, just an unimproved one.
    // Better than failing a request the user has already paid for.
    logWarn("[resume-workflow]", "Content improvement failed — rendering unimproved", {
      error: error instanceof Error ? error.message : String(error),
    })
    return undefined
  })

  const content = await deps.generate({
    formData,
    evaluationContext,
    iteration: 0,
    maxIterations: 1,
    language,
    // Unfilled gap markers are stripped at the render entry (generateResumeHtml), which
    // guarantees the invariant for every path into the renderer, not just this one.
    improvedContent,
    preferredStyle,
  })

  const finalEvaluation = await rescore(deps, content, evaluationContext)
  const finalScore = finalEvaluation?.overallScore ?? initialScore

  // The pre-refactor loop reverted a regression to its best-scoring previous iteration. That
  // guard did not "survive" the refactor because what it reverted TO no longer exists: there is
  // one candidate now, not a series, and the only alternative is the candidate's own unimproved
  // resume — which is what they paid to replace. So a regression is REPORTED, not hidden: the
  // rescore is echoed as-is and the UI states a drop in neutral terms (spec §5, honest
  // calibration). Note the two scores are not strictly comparable — the "before" scored the
  // uploaded document, the "after" scores a re-rendered one — which is why ATS/structure
  // criteria should be assigned deterministically rather than re-scored (spec §5, open).
  const scoreRegressed = !!finalEvaluation && finalScore < initialScore
  if (scoreRegressed) {
    logWarn("[resume-workflow]", "Rescore came in below the original — reporting the drop, not hiding it", {
      initialScore,
      finalScore,
    })
  }

  logInfo("[resume-workflow]", "Workflow complete", {
    initialScore,
    finalScore,
    scoreRegressed,
    rescored: !!finalEvaluation,
    improved: !!improvedContent,
  })

  return {
    content,
    type: "resume",
    variation: 1,
    finalEvaluation: finalEvaluation ?? synthesizeEvaluation(evaluationContext),
    attempts: [
      { iteration: 0, score: initialScore, readinessLevel: toReadinessLevel(evaluationContext.readinessLevel), summary: "Original resume" },
      { iteration: 1, score: finalScore, readinessLevel: finalEvaluation?.readinessLevel ?? "unknown", summary: finalEvaluation?.summary ?? "Improved resume" },
    ],
    scoreRegressed,
    reachedTarget: finalScore >= targetScore,
    targetScore,
    maxIterations: 1,
    winningIteration: 1,
  }
}

/**
 * Score the rendered resume for the before/after card.
 *
 * Non-fatal by construction: the resume is already generated and downloadable at this point,
 * so a scoring failure must never turn a successful generation into an error page.
 */
async function rescore(
  deps: ResumeWorkflowDependencies,
  html: string,
  context: EvaluationSummary,
): Promise<EnhancedEvaluateResumeResponse | undefined> {
  try {
    const text = extractVisibleText(html)
    if (text.length < 100) {
      logWarn("[resume-workflow]", "Rendered resume too short to rescore", { textLength: text.length })
      return undefined
    }
    // The context is passed for its targeting fields only (role, seniority, job description);
    // the scores it carries describe the original resume and are not read here.
    return await deps.evaluate(text, { ...context, sourceResumeText: text })
  } catch (error) {
    logWarn("[resume-workflow]", "Rescore failed (non-fatal)", {
      error: error instanceof Error ? error.message : String(error),
    })
    return undefined
  }
}

/**
 * Stand-in "after" evaluation for when the rescore did not run.
 *
 * The response type requires a finalEvaluation, and the UI reads its score to draw the card.
 * Echoing the original evaluation shows no improvement rather than inventing one.
 */
function synthesizeEvaluation(context: EvaluationSummary): EnhancedEvaluateResumeResponse {
  return {
    overallScore: context.overallScore ?? 0,
    criteria: [],
    readinessLevel: READINESS_LEVELS.includes(context.readinessLevel as ReadinessLevel)
      ? (context.readinessLevel as ReadinessLevel)
      : "needs-work",
    atsScore: context.atsScore ?? 0,
    keywordMatch: { matched: [], missing: context.missingKeywords ?? [] },
    improvementRoadmap: context.improvementRoadmap ?? [],
    competitiveAdvantage: [],
    redFlags: context.redFlags ?? [],
    strengths: context.topStrengths ?? [],
    improvements: context.improvements ?? [],
    quickWins: context.quickWins ?? [],
    atsTips: context.atsTips ?? [],
    summary: "Resume improved and reformatted.",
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
