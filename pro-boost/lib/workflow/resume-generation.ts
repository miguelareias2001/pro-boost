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
 * postprocessAiOutput, buildPhotoBlock/ensureRelativeBody,
 * validateGeneratedResume and every corrective retry loop. A renderer cannot emit a missing
 * section heading or an unclosed tag, so there is nothing left for a validator to catch.
 */

import sanitizeHtml from "sanitize-html"
import type { EvaluationSummary } from "@/lib/evaluate/summary"
import type { FormData } from "@/lib/types"
import { SANITIZE_CONFIG } from "@/lib/sanitize-config"
import { renderResumeHtml } from "@/lib/render/render-resume"
import { STYLE_PRESETS, STYLE_NAMES, resolveStyleName, type StyleName } from "@/lib/render/styles"
import type { ImprovedContent } from "@/lib/workflow/content-improver"
import { logInfo } from "@/lib/logger"

export interface ResumeGenerationInput {
  formData: FormData
  evaluationContext?: EvaluationSummary
  iteration: number
  maxIterations: number
  language?: string
  improvedContent?: ImprovedContent
  preferredStyle?: string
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
 * Reduce a possibly-full street address to its city/region tail.
 *
 * `formData.address` is populated by AI extraction of the uploaded PDF, so it can carry a
 * full street address ("Rua das Flores 12, 3º Esq, 1200-192 Lisboa"). RenderContact.city
 * contracts city/region only (ATS + privacy), so take the last comma segment and strip
 * postal-code digits rather than trusting the field.
 */
function cityFromAddress(address: unknown): string | undefined {
  if (typeof address !== "string") return undefined
  const lastSegment = address.split(",").map((s) => s.trim()).filter(Boolean).pop() ?? ""
  const city = lastSegment.replace(/\d[\d\s-]*/g, " ").replace(/\s{2,}/g, " ").trim()
  return city || undefined
}

/**
 * Pick a style when the user did not choose one in /form.
 *
 * The model used to make this call from a prose description of each preset, which meant the
 * same candidate could get a different template on every run. This reads the same
 * `industries` token the prompt used to show it, so the mapping is unchanged — it is just
 * deterministic now. Ties resolve by STYLE_NAMES order, and anything unmatched gets modern.
 * Terms must match at a word start — bare substring matching let "hr" hit inside "Chrome"
 * and "arts" inside "smartsheet", silently misassigning the preset.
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
      .filter((term) => term.length > 0 && new RegExp(`\\b${term}`).test(haystack)).length
    if (hits > bestHits) {
      best = name
      bestHits = hits
    }
  }
  return best
}

/**
 * Render a resume. Zero LLM calls — the caller owns content improvement.
 *
 * Phase 2 briefly had this call the content improver itself, to stop the old fast path from
 * re-emitting formData verbatim. The workflow now always improves before calling here, so
 * that fallback would fire only when improvement had *already* failed upstream, buying a
 * second failure at the price of a second call. Without improved content we render the form
 * data as-is: unimproved, but a resume, which beats an error page.
 */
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

  const content = input.improvedContent ?? formDataToContent(input.formData)

  const html = renderResumeHtml({
    content,
    contact: {
      fullName: input.formData?.fullName ?? "",
      email: input.formData?.email ?? "",
      phone: input.formData?.phone ?? "",
      city: cityFromAddress(input.formData?.address),
      linkedin: input.formData?.linkedin,
      website: input.formData?.website,
    },
    style,
    language,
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
