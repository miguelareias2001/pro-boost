/**
 * Pure-code handling of metric gap markers (spec §3): the improver emits localized
 * markers (e.g. "[add metric]") where a number is missing; the /form review step
 * surfaces them for the user to fill; whatever remains is stripped before render so
 * the final output is clean — qualitative bullet, never an invented number.
 */

import { ALL_METRIC_MARKERS } from "@/lib/workflow/shared-templates"
import type { ImprovedContent } from "@/lib/workflow/content-improver"

export interface GapRef {
  /** Stable address of the text carrying the marker (e.g. "summary", "exp-0-2", "proj-1-desc"). */
  id: string
  section: "summary" | "experience" | "projects"
  /** Human label for the UI — role @ company, or project name. */
  label: string
  /** The full text containing the marker. */
  text: string
}

function hasMarker(text: string | undefined): text is string {
  return !!text && ALL_METRIC_MARKERS.some((m) => text.includes(m))
}

/** Scan improved content for unfilled metric markers. Deterministic, no LLM. */
export function findMarkerGaps(content: ImprovedContent): GapRef[] {
  const gaps: GapRef[] = []
  if (hasMarker(content.professionalSummary)) {
    gaps.push({ id: "summary", section: "summary", label: "Professional summary", text: content.professionalSummary })
  }
  content.experience.forEach((exp, i) => {
    exp.bullets.forEach((bullet, b) => {
      if (hasMarker(bullet)) {
        gaps.push({ id: `exp-${i}-${b}`, section: "experience", label: [exp.role, exp.company].filter(Boolean).join(" — "), text: bullet })
      }
    })
  })
  ;(content.projects ?? []).forEach((project, i) => {
    if (hasMarker(project.description)) {
      gaps.push({ id: `proj-${i}-desc`, section: "projects", label: project.name || "Project", text: project.description })
    }
    ;(project.bullets ?? []).forEach((bullet, b) => {
      if (hasMarker(bullet)) {
        gaps.push({ id: `proj-${i}-${b}`, section: "projects", label: project.name || "Project", text: bullet })
      }
    })
  })
  return gaps
}

function replaceFirstMarker(text: string, value: string): string {
  for (const marker of ALL_METRIC_MARKERS) {
    const idx = text.indexOf(marker)
    if (idx !== -1) return text.slice(0, idx) + value + text.slice(idx + marker.length)
  }
  return text
}

/** Apply the user's fills (gap id → the real figure they typed). Empty fills are skipped. */
export function applyGapFills(content: ImprovedContent, fills: Record<string, string>): ImprovedContent {
  const fillFor = (id: string, text: string): string => {
    const value = (fills[id] ?? "").trim()
    return value ? replaceFirstMarker(text, value) : text
  }
  return {
    ...content,
    professionalSummary: fillFor("summary", content.professionalSummary),
    experience: content.experience.map((exp, i) => ({
      ...exp,
      bullets: exp.bullets.map((bullet, b) => fillFor(`exp-${i}-${b}`, bullet)),
    })),
    projects: content.projects?.map((project, i) => ({
      ...project,
      description: project.description ? fillFor(`proj-${i}-desc`, project.description) : project.description,
      bullets: project.bullets?.map((bullet, b) => fillFor(`proj-${i}-${b}`, bullet)),
    })),
  }
}

// Connectors that introduced the number a marker stood for. Per output language.
const CONNECTORS =
  "by|to|of|in|at|per|around|about|por|em|de|para|a|até|un|una|um|uma|hasta|di|del|della|circa|auf|von|zu|etwa|à|en|dans|environ"

// Any bracketed segment is treated as a marker — the localized metric markers, but also
// factual placeholders the model is forbidden from writing yet occasionally invents
// ("[add dates]"). The connector immediately before it is consumed in the same match:
// removing only the marker from "cut time by [add metric] through reviews" leaves the
// broken "cut time by through reviews", and the end-of-clause pass below cannot see a
// connector stranded mid-sentence.
const MARKER_WITH_CONNECTOR_RE = new RegExp(`(?:\\s+(?:${CONNECTORS}))?\\s*\\[[^\\]]*\\]`, "gi")

// Connectors left dangling at a clause end after marker removal.
const DANGLING_CONNECTOR_RE = new RegExp(`\\s+(?:${CONNECTORS})\\s*(?=[.,;:!?]|$)`, "gi")

// A trailing clause left holding nothing but a gerund once its marker was removed
// ("…, reaching" / "…, resultando"). The improver is instructed never to write one and the
// improve step trims any that slip through, but this path also serves /form pass-through and
// user-edited content, so the invariant is closed here too: no bullet ends on a bare gerund.
const DANGLING_GERUND_CLAUSE_RE = /,\s*(?:and|while|thereby|thus|e|enquanto|assim|y|et|und)?\s*[\p{L}]+(?:ing|ando|endo|indo)\s*(?=[.;!?]|$)/iu

/** Remove any remaining markers and tidy the sentence — the bullet stays qualitative. */
export function stripMarkers(text: string): string {
  // Marker-free text is returned byte-identical: the grammar cleanup below must never get
  // the chance to "fix" legitimate content (a company name ending in a connector word, a
  // deliberate space before punctuation) when there was no marker to clean up after.
  if (!/\[[^\]]*\]/.test(text)) return text
  return text
    .replace(MARKER_WITH_CONNECTOR_RE, "")
    .replace(DANGLING_CONNECTOR_RE, "")
    .replace(DANGLING_GERUND_CLAUSE_RE, "")
    .replace(/\s{2,}/g, " ")
    // Collapse space before punctuation only when the punctuation ENDS a token. A "." that
    // starts one must keep its space, or "across .NET" glues into "across.NET".
    .replace(/\s+([.,;:!?])(?!\w)/g, "$1")
    .replace(/\(\s*\)/g, "")
    .trim()
}

/**
 * Final guarantee before render: the renderer never sees a marker (spec §3 — clean output).
 *
 * Runs over EVERY field, factual ones included. The improver is forbidden from writing
 * bracketed placeholders outside prose, but a leaked "[add dates]" in a dates field must
 * still die here — stripped to "" it is gracefully omitted by the renderer instead of
 * printed to the candidate's PDF.
 */
export function stripAllMarkers(content: ImprovedContent): ImprovedContent {
  const opt = (s: string | undefined) => (s === undefined ? undefined : stripMarkers(s))
  return {
    ...content,
    professionalSummary: stripMarkers(content.professionalSummary),
    experience: content.experience.map((exp) => ({
      role: stripMarkers(exp.role),
      company: stripMarkers(exp.company),
      dates: stripMarkers(exp.dates),
      bullets: exp.bullets.map(stripMarkers).filter((b) => b.length > 0),
    })),
    education: content.education.map((entry) => ({
      degree: stripMarkers(entry.degree),
      school: stripMarkers(entry.school),
      year: stripMarkers(entry.year),
    })),
    skills: content.skills.map(stripMarkers).filter((s) => s.length > 0),
    certifications: content.certifications?.map((cert) => ({
      name: stripMarkers(cert.name),
      issuer: opt(cert.issuer),
      year: opt(cert.year),
    })),
    languages: content.languages?.map((lang) => ({
      language: stripMarkers(lang.language),
      proficiency: opt(lang.proficiency),
    })),
    projects: content.projects?.map((project) => ({
      name: stripMarkers(project.name),
      description: opt(project.description),
      bullets: project.bullets?.map(stripMarkers).filter((b) => b.length > 0),
    })),
  }
}
