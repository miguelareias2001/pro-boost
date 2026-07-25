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
import { stripAllMarkers } from "@/lib/workflow/gap-markers"
import { localizeDateString, localizeLanguageName, localizeProficiency } from "@/lib/workflow/shared-templates"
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
 * Compose a display dates string from whichever fields the entry actually carries.
 *
 * The /form writes startDate/endDate; the legacy FormData shape carried a single free-text
 * duration. A missing side is simply omitted — never a placeholder, never a dangling dash.
 */
function composeDates(entry: { duration?: unknown; dates?: unknown; startDate?: unknown; endDate?: unknown }): string {
  for (const direct of [entry.duration, entry.dates]) {
    if (isNonEmpty(direct)) return direct.trim()
  }
  return [entry.startDate, entry.endDate].filter(isNonEmpty).map((s) => s.trim()).join(" – ")
}

/**
 * Factual sections (certifications, languages, projects) flow from /form STRAIGHT to the
 * renderer — the improver only owns prose (summary, experience bullets, and project bullets
 * when the user kept the improver's project). A defined array on formData means the user
 * reviewed that section, so it wins even when empty (they deleted everything); undefined
 * means the payload predates the /form step and the improver's output stands.
 *
 * TODO(shape-unification): formData is typed FormData but at runtime carries the
 * ExtractedResumeData shape written by /form. The reads below are defensive because of that
 * mismatch (lib/types.ts) — fold them into the type once the shapes are unified.
 */
function applyFactualOverrides(content: ImprovedContent, formData: FormData): ImprovedContent {
  const form = formData as unknown as {
    experience?: Array<{ role?: unknown; position?: unknown; company?: unknown; duration?: unknown; dates?: unknown; startDate?: unknown; endDate?: unknown }>
    education?: Array<{ degree?: unknown; school?: unknown; institution?: unknown; year?: unknown; startDate?: unknown; endDate?: unknown }>
    certifications?: Array<{ name?: unknown; issuer?: unknown; year?: unknown }>
    languages?: Array<{ language?: unknown; proficiency?: unknown }>
    projects?: Array<{ name?: unknown; description?: unknown }>
  }
  const result = { ...content }

  // Per-job dates are factual: whatever the user reviewed in /form wins over anything the
  // improver wrote. Entries match by position when the counts line up (the improver receives
  // the form's entries and keeps them); otherwise by role+company, tolerating the improver
  // having translated the role. An unmatched entry keeps the improver's dates — the marker
  // strip at the render entry still guarantees no placeholder survives.
  if (Array.isArray(form.experience)) {
    const formExperience = form.experience
    const keyOf = (role: unknown, company: unknown) =>
      [role, company].filter(isNonEmpty).join("@").trim().toLowerCase()
    result.experience = content.experience.map((exp, i) => {
      const match = formExperience.length === content.experience.length
        ? formExperience[i]
        : formExperience.find((f) => keyOf(f.role ?? f.position, f.company) === keyOf(exp.role, exp.company))
      return match ? { ...exp, dates: composeDates(match) } : exp
    })
  }

  // Education is entirely factual (institution, degree, year) — rebuild it from the form.
  if (Array.isArray(form.education)) {
    result.education = form.education
      .map((entry) => ({
        degree: isNonEmpty(entry?.degree) ? entry.degree.trim() : "",
        school: isNonEmpty(entry?.school) ? entry.school.trim() : isNonEmpty(entry?.institution) ? entry.institution.trim() : "",
        year: composeDates({ duration: (entry as { year?: unknown })?.year, startDate: entry?.startDate, endDate: entry?.endDate }),
      }))
      .filter((entry) => entry.degree || entry.school)
  }

  if (Array.isArray(form.certifications)) {
    result.certifications = form.certifications
      .filter((c) => isNonEmpty(c?.name))
      .map((c) => ({
        name: (c.name as string).trim(),
        issuer: isNonEmpty(c?.issuer) ? c.issuer.trim() : undefined,
        year: isNonEmpty(c?.year) ? c.year.trim() : undefined,
      }))
  }

  if (Array.isArray(form.languages)) {
    result.languages = form.languages
      .filter((l) => isNonEmpty(l?.language))
      .map((l) => ({
        language: (l.language as string).trim(),
        proficiency: isNonEmpty(l?.proficiency) ? l.proficiency.trim() : undefined,
      }))
  }

  if (Array.isArray(form.projects)) {
    const improvedBullets = new Map(
      asArray<NonNullable<ImprovedContent["projects"]>[number]>(content.projects)
        .filter((p) => isNonEmpty(p?.name))
        .map((p) => [p.name.trim().toLowerCase(), p.bullets] as const),
    )
    result.projects = form.projects
      .filter((p) => isNonEmpty(p?.name))
      .map((p) => ({
        name: (p.name as string).trim(),
        description: isNonEmpty(p?.description) ? p.description.trim() : undefined,
        bullets: improvedBullets.get((p.name as string).trim().toLowerCase()),
      }))
  }

  return result
}

// Segments that are a street line rather than a place: house numbers, floors, apartments.
const STREET_SEGMENT_RE = /\b(?:rua|avenida|av|travessa|praca|praça|largo|estrada|urbanizacao|urbanização|lote|andar|esq|dto|dtº|esqº|apt|apartamento|bloco|calle|carrer|street|st|road|rd|avenue|ave|lane|ln|drive|dr|suite|apt|floor|strasse|straße|rue|via)\b/i

/**
 * Reduce a possibly-full street address to its city/region part.
 *
 * `formData.address` is either typed into /form's "Location" field ("Porto, Portugal") or
 * populated by AI extraction of the uploaded PDF, where it can carry a full street address
 * ("Rua das Flores 12, 3º Esq, 1200-192 Lisboa"). RenderContact.city contracts city/region only
 * (ATS + privacy).
 *
 * Taking the LAST comma segment was wrong for the common case: "Porto, Portugal" collapsed to
 * "Portugal" and the candidate's city disappeared from the header. Street-looking segments are
 * dropped instead, and up to two place segments are kept — city plus country/region is the
 * shape a resume header wants.
 */
function cityFromAddress(address: unknown): string | undefined {
  if (typeof address !== "string") return undefined
  const places = address
    .split(",")
    .map((segment) => segment.replace(/\d[\d\s/-]*/g, " ").replace(/\s{2,}/g, " ").trim())
    .filter((segment) => segment.length > 1 && !STREET_SEGMENT_RE.test(segment))
  return places.slice(-2).join(", ") || undefined
}

/**
 * Rewrite the closed-set factual fields into the output language.
 *
 * These fields come from /form and never pass through the improver (applyFactualOverrides runs
 * after it and overwrites them), so no prompt rule can localize them — an English document
 * otherwise ships "Setembro 2023 – Presente" and "Português (língua materna)".
 */
function localizeFactualFields(content: ImprovedContent, language: string): ImprovedContent {
  const date = (value: string) => localizeDateString(value, language)
  return {
    ...content,
    experience: content.experience.map((entry) => ({ ...entry, dates: date(entry.dates) })),
    education: content.education.map((entry) => ({ ...entry, year: date(entry.year) })),
    certifications: content.certifications?.map((entry) => ({
      ...entry,
      year: entry.year ? date(entry.year) : entry.year,
    })),
    languages: content.languages?.map((entry) => ({
      language: localizeLanguageName(entry.language, language),
      proficiency: entry.proficiency ? localizeProficiency(entry.proficiency, language) : entry.proficiency,
    })),
  }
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

  // stripAllMarkers LAST, after the overrides: the invariant is that no literal "[...]"
  // marker ever reaches the rendered document, whichever path produced each field —
  // improver output, /form pass-through, or the unimproved formData fallback.
  const content = stripAllMarkers(
    localizeFactualFields(
      applyFactualOverrides(
        input.improvedContent ?? formDataToContent(input.formData),
        input.formData,
      ),
      language,
    ),
  )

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
