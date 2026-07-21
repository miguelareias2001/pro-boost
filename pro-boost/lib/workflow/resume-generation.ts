/**
 * Resume "generation" — now a deterministic render, not an LLM call.
 *
 * This module used to ask a model to author the entire HTML document (~8k output tokens),
 * then spend up to four more calls policing the result: a truncation retry, a validator
 * corrective pass, and up to two hallucination correctives. That design made the document's
 * structure, styling and page-fill a per-request lottery, and the retries were the single
 * biggest contributor to generation latency.
 *
 * The split is now clean:
 *   - content-improver.ts owns WHAT the resume says (structured JSON, one LLM call)
 *   - lib/render/render-resume.ts owns HOW it looks (pure code, zero LLM calls)
 *
 * Deleted with the prompt: STRICT_OUTPUT_CONSTRAINTS, CONTENT_QUALITY_RULES, the five
 * per-style HTML+CSS TEMPLATE fixtures, STYLE_SELECTION_BLOCK, the few-shot examples,
 * postprocessAiOutput, buildPhotoBlock/ensureRelativeBody (the renderer places the photo),
 * validateGeneratedResume and every corrective retry loop. A renderer cannot emit a missing
 * section heading or an unclosed tag, so there is nothing left for a validator to catch.
 */

import sanitizeHtml from "sanitize-html"
import type { EvaluationSummary } from "@/lib/evaluate/summary"
import type { FormData } from "@/lib/types"
import { SANITIZE_CONFIG } from "@/lib/sanitize-config"
import { renderResumeHtml } from "@/lib/render/render-resume"
import { STYLE_PRESETS, STYLE_NAMES, resolveStyleName, type StyleName } from "@/lib/render/styles"
import { improveResumeContent, type ImprovedContent } from "@/lib/workflow/content-improver"
import { logInfo, logWarn } from "@/lib/logger"

export interface ResumeGenerationInput {
  formData: FormData
  evaluationContext?: EvaluationSummary
  iteration: number
  maxIterations: number
  language?: string
  improvedContent?: ImprovedContent
  preferredStyle?: string
  photoDataUri?: string // base64 JPEG data URI of profile photo
}

/**
 * Array fields that arrive from outside cannot be trusted to be arrays.
 *
 * `formData` originates in localStorage (the evaluation writes its extractedData there), so
 * by the time it reaches generation it is both model-authored and user-editable. The old
 * `x || []` idiom does not guard this: a non-array object is truthy, passes the fallback,
 * then throws on `.map`.
 */
function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

function isNonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

/**
 * Split a free-text role description into bullets.
 *
 * Only used on the fallback path where no improved content exists (no evaluation context, so
 * content-improver never ran). Splits on explicit line breaks and bullet glyphs first, since
 * that is how users paste them; falls back to sentence boundaries. Deliberately conservative
 * — it re-shapes the user's own words and never invents any.
 */
function splitIntoBullets(description: string): string[] {
  const byLine = description
    .split(/[\r\n]+|\s*[•·‣▪–-]\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1)

  if (byLine.length > 1) return byLine

  return description
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1)
}

/**
 * Map raw formData onto the same shape content-improver produces, so the renderer has a
 * single input type regardless of which path produced the content.
 */
function formDataToContent(formData: FormData): ImprovedContent {
  return {
    professionalSummary: isNonEmpty(formData.professionalSummary) ? formData.professionalSummary : "",
    experience: asArray<FormData["experience"][number]>(formData.experience).map((e) => ({
      role: isNonEmpty(e?.position) ? e.position : "",
      company: isNonEmpty(e?.company) ? e.company : "",
      dates: isNonEmpty(e?.duration) ? e.duration : "",
      bullets: isNonEmpty(e?.description) ? splitIntoBullets(e.description) : [],
    })),
    education: asArray<FormData["education"][number]>(formData.education).map((e) => ({
      degree: isNonEmpty(e?.degree) ? e.degree : "",
      school: isNonEmpty(e?.institution) ? e.institution : "",
      year: isNonEmpty(e?.year) ? e.year : "",
    })),
    skills: asArray<unknown>(formData.skills).filter(isNonEmpty),
  }
}

/**
 * Pick a style when the user did not choose one in /form.
 *
 * The model used to make this call from a prose description of each preset, which meant the
 * same candidate could get a different template on every run. This reads the same
 * `industries` token the prompt used to show it, so the mapping is unchanged — it is just
 * deterministic now. Ties resolve by STYLE_NAMES order, and anything unmatched gets modern.
 */
function pickStyleForRole(input: ResumeGenerationInput): StyleName {
  const haystack = [
    input.evaluationContext?.targetRole,
    input.formData?.jobTitle,
    input.formData?.department,
    input.formData?.company,
  ]
    .filter(isNonEmpty)
    .join(" ")
    .toLowerCase()

  if (!haystack) return "modern"

  let best: StyleName = "modern"
  let bestHits = 0
  for (const name of STYLE_NAMES) {
    const hits = STYLE_PRESETS[name].industries
      .split(",")
      .map((term) => term.trim().toLowerCase())
      .filter((term) => term.length > 0 && haystack.includes(term)).length
    if (hits > bestHits) {
      best = name
      bestHits = hits
    }
  }
  return best
}

/**
 * Resolve the content to render.
 *
 * A deterministic renderer cannot improve anything — it only formats. So the improvement
 * step is no longer optional when an evaluation exists: without it, a high-scoring resume
 * would be re-emitted verbatim from formData and the user would pay a credit for a reformat.
 * If improvement fails we still render, from the raw formData, rather than failing the
 * request — a plain resume beats an error page.
 */
async function resolveContent(input: ResumeGenerationInput): Promise<ImprovedContent> {
  if (input.improvedContent) return input.improvedContent

  if (input.evaluationContext) {
    try {
      return await improveResumeContent({
        formData: input.formData,
        evaluationContext: input.evaluationContext,
        iteration: input.iteration,
        maxIterations: input.maxIterations,
        language: input.language,
      })
    } catch (error) {
      logWarn("[resume-generation]", "Content improvement failed — rendering from formData", {
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return formDataToContent(input.formData)
}

export async function generateResumeHtml(input: ResumeGenerationInput): Promise<string> {
  const style = input.preferredStyle
    ? resolveStyleName(input.preferredStyle)
    : pickStyleForRole(input)
  const language = input.evaluationContext?.detectedLanguage || input.language || "en"

  logInfo("[resume-generation]", "Rendering resume HTML", {
    iteration: input.iteration,
    hasEvalContext: !!input.evaluationContext,
    hasImprovedContent: !!input.improvedContent,
    style,
    language,
  })

  const content = await resolveContent(input)

  const html = renderResumeHtml({
    content,
    contact: {
      fullName: input.formData?.fullName ?? "",
      email: input.formData?.email ?? "",
      phone: input.formData?.phone ?? "",
      city: input.formData?.address,
      linkedin: input.formData?.linkedin,
      website: input.formData?.website,
    },
    style,
    language,
    photoDataUri: input.photoDataUri,
    // Second layer only — escapeHtml in the renderer is the primary boundary, so this should
    // find nothing. Scoped to the body fragment because sanitize-html strips comments and the
    // doctype; running it over the whole document would delete the style marker on line 2.
    sanitizeFragment: (fragment) => sanitizeHtml(fragment, SANITIZE_CONFIG),
  })

  logInfo("[resume-generation]", "Resume HTML rendered", {
    style,
    contentLength: html.length,
    experienceEntries: content.experience.length,
    bullets: content.experience.reduce((sum, e) => sum + asArray(e.bullets).length, 0),
  })

  return html
}
