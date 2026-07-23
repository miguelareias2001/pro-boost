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

// Connectors that dangle when the number they introduced is removed
// ("Cut deployment time by [add metric]" → "Cut deployment time"). Per output language.
const DANGLING_CONNECTOR_RE =
  /\s+(?:by|to|of|in|at|per|around|about|por|em|de|para|a|até|un|una|um|uma|hasta|di|del|della|circa|auf|von|zu|etwa|à|en|dans|environ)\s*(?=[.,;:!?]|$)/gi

/** Remove any remaining markers and tidy the sentence — the bullet stays qualitative. */
export function stripMarkers(text: string): string {
  let out = text
  for (const marker of ALL_METRIC_MARKERS) out = out.split(marker).join("")
  return out
    .replace(DANGLING_CONNECTOR_RE, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .trim()
}

/** Final guarantee before render: the renderer never sees a marker (spec §3 — clean output). */
export function stripAllMarkers(content: ImprovedContent): ImprovedContent {
  return {
    ...content,
    professionalSummary: stripMarkers(content.professionalSummary),
    experience: content.experience.map((exp) => ({
      ...exp,
      bullets: exp.bullets.map(stripMarkers).filter((b) => b.length > 0),
    })),
    projects: content.projects?.map((project) => ({
      ...project,
      description: project.description ? stripMarkers(project.description) : project.description,
      bullets: project.bullets?.map(stripMarkers).filter((b) => b.length > 0),
    })),
  }
}
