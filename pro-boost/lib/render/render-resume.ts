/**
 * Deterministic resume renderer.
 *
 * This replaces asking an LLM to author the whole HTML document (~8k output tokens per
 * resume). The model's job is now content only — `ImprovedContent` JSON — and the document
 * is assembled here from the `STYLE_PRESETS` tokens. Consequences worth stating plainly:
 *
 *  - Same input renders byte-identical output. No truncation, no malformed HTML, no
 *    "the model ignored the style this time".
 *  - Every string that came from the model or from user-editable localStorage is passed
 *    through `escapeHtml`. The renderer emits the tags; the content never can.
 *
 * Styling is inline `style="…"` attributes rather than one `<style>` block because
 * SANITIZE_CONFIG does not allowlist the `style` TAG (it would be escaped into visible text)
 * while it does allow the `style` ATTRIBUTE. Keeping the CSS inline means the document
 * survives the sanitize pass unchanged.
 *
 * ATS constraints baked in: single column, standard `<h1>/<h2>/<h3>/<ul>` semantics, no
 * layout tables, no icons or decorative glyphs, no images.
 */

import type { ImprovedContent } from "@/lib/workflow/content-improver"
import { escapeHtml } from "@/lib/render/escape"
import { STYLE_PRESETS, resolveStyleName, type StyleName, type StylePreset } from "@/lib/render/styles"

export interface RenderContact {
  fullName: string
  email: string
  phone: string
  /** City / region only — never a full street address (ATS + privacy). */
  city?: string
  linkedin?: string
  website?: string
}

export interface RenderInput {
  content: ImprovedContent
  contact: RenderContact
  style: StyleName
  language: string
  /**
   * Optional second-layer sanitizer, applied to the rendered BODY only.
   *
   * It deliberately does not see the document shell. sanitize-html strips comments and the
   * doctype, which would destroy the `<!-- resume-style: NAME -->` marker on line 2 (the
   * contract the PDF route and telemetry read) and the `<!DOCTYPE html>` the print layout
   * depends on. The old pipeline sanitized the whole document and then re-injected both by
   * regex; scoping the sanitizer to the fragment that actually contains model-derived text
   * removes the need for that repair step entirely.
   */
  sanitizeFragment?: (html: string) => string
}

/**
 * Section headings per language. The evaluator scores `ats_parsing` partly on these being
 * the STANDARD headings for the document's language, so they are a fixed lookup rather than
 * anything the model gets to phrase. Unknown languages fall back to English.
 */
const SECTION_HEADINGS: Record<
  string,
  {
    summary: string
    experience: string
    education: string
    skills: string
    certifications: string
    languages: string
    projects: string
  }
> = {
  en: { summary: "Professional Summary", experience: "Experience", education: "Education", skills: "Skills", certifications: "Certifications", languages: "Languages", projects: "Projects" },
  pt: { summary: "Resumo Profissional", experience: "Experiência", education: "Formação", skills: "Competências", certifications: "Certificações", languages: "Idiomas", projects: "Projetos" },
  es: { summary: "Resumen Profesional", experience: "Experiencia", education: "Educación", skills: "Habilidades", certifications: "Certificaciones", languages: "Idiomas", projects: "Proyectos" },
  fr: { summary: "Résumé Professionnel", experience: "Expérience", education: "Formation", skills: "Compétences", certifications: "Certifications", languages: "Langues", projects: "Projets" },
  de: { summary: "Professionelle Zusammenfassung", experience: "Berufserfahrung", education: "Bildung", skills: "Fähigkeiten", certifications: "Zertifizierungen", languages: "Sprachen", projects: "Projekte" },
  it: { summary: "Profilo Professionale", experience: "Esperienza", education: "Istruzione", skills: "Competenze", certifications: "Certificazioni", languages: "Lingue", projects: "Progetti" },
}

function headingsFor(language: string) {
  return SECTION_HEADINGS[language] ?? SECTION_HEADINGS.en
}

/** Drop entries that are entirely blank so the renderer never emits an empty shell. */
function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

/** Array fields arrive from localStorage and model JSON — neither can be trusted to be an array. */
function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

/** Join the parts of a line that may individually be missing, e.g. "Role · Company". */
function joinParts(parts: Array<string | undefined>, separator: string): string {
  return parts.filter(nonEmpty).map((p) => escapeHtml(p.trim())).join(separator)
}

// ─── Sub-renderers ────────────────────────────────────────────────────────────

function renderHeader(contact: RenderContact, p: StylePreset): string {
  const centered = p.contactLayout === "centered"
  const background = p.headerGradient !== "none" ? p.headerGradient : p.headerBg
  // Classic's 2px radius is "sharp corners" by design, so it gets none at all; every other
  // preset rounds the header's top corners by its own token.
  const radius = p.cornerRadius === "2px" ? "" : `border-radius:${p.cornerRadius} ${p.cornerRadius} 0 0;`
  const padding = p.headerPadding

  const contactLine = joinParts(
    [contact.email, contact.phone, contact.city, contact.linkedin, contact.website],
    " | ",
  )

  // Classic's signature short gold rule under the name. Rendered as an <hr> because there is
  // no ::after available without a stylesheet.
  const rule = centered
    ? `<hr style="width:60px;height:2px;border:0;background:${p.accent};margin:8px auto 0;">`
    : ""

  return (
    `<header style="padding:${padding};background:${background};color:#FFFFFF;${radius}` +
    `${centered ? "text-align:center;" : ""}">` +
    `<h1 style="margin:0;font-size:${p.nameFontSize};font-weight:700;letter-spacing:${p.letterSpacing};color:#FFFFFF;">` +
    `${escapeHtml(contact.fullName)}</h1>` +
    rule +
    (contactLine ? `<p style="margin:6px 0 0;font-size:11px;opacity:0.9;">${contactLine}</p>` : "") +
    `</header>`
  )
}

/** Section heading, styled per the preset's four heading treatments. */
function renderSectionTitle(text: string, p: StylePreset): string {
  const transform = p.sectionTitleCase === "uppercase" ? "text-transform:uppercase;" : ""
  const base = `margin:0 0 8px;font-weight:700;${transform}`
  const label = escapeHtml(text)

  switch (p.sectionHeaderStyle) {
    case "underline":
      return `<h2 style="${base}font-size:14px;color:${p.headerBg};border-bottom:2px solid ${p.accent};padding-bottom:4px;letter-spacing:0.01em;">${label}</h2>`
    case "spacing-only":
      return `<h2 style="${base}font-size:11px;font-weight:600;color:${p.accent};letter-spacing:0.1em;">${label}</h2>`
    case "background":
      return `<h2 style="${base}font-size:12px;color:${p.headerBg};background:${p.subtle};padding:4px 10px;letter-spacing:0.04em;">${label}</h2>`
    case "left-border":
    default:
      return `<h2 style="${base}font-size:13px;color:${p.headerBg};border-left:${p.sectionHeaderBorder};padding-left:10px;letter-spacing:0.06em;">${label}</h2>`
  }
}

function renderSection(title: string, body: string, p: StylePreset, isFirst: boolean): string {
  if (!body) return ""
  const divider = isFirst ? "" : `border-top:1px solid ${p.separator};padding-top:${p.sectionSpacing};`
  return (
    `<section style="padding:0 24px;margin:${p.sectionSpacing} 0 0;${divider}">` +
    renderSectionTitle(title, p) +
    body +
    `</section>`
  )
}

function renderSummary(summary: string, p: StylePreset): string {
  if (!nonEmpty(summary)) return ""
  return `<p style="margin:0;font-size:11px;line-height:1.5;color:${p.text};">${escapeHtml(summary.trim())}</p>`
}

function renderExperience(entries: ImprovedContent["experience"], p: StylePreset): string {
  const rendered = asArray<ImprovedContent["experience"][number]>(entries)
    .map((entry) => {
      const heading = joinParts([entry?.role, entry?.company], " &middot; ")
      const bullets = asArray<string>(entry?.bullets).filter(nonEmpty)
      if (!heading && bullets.length === 0) return ""

      const dates = nonEmpty(entry?.dates)
        ? `<span style="font-size:11px;color:#6B7280;white-space:nowrap;">${escapeHtml(entry.dates.trim())}</span>`
        : ""
      const bulletList = bullets.length > 0
        ? `<ul style="margin:4px 0 0 18px;padding:0;font-size:11px;line-height:1.4;color:${p.text};">` +
          bullets.map((b) => `<li style="margin-bottom:${p.bulletSpacing};">${escapeHtml(b.trim())}</li>`).join("") +
          `</ul>`
        : ""

      // page-break-inside:avoid keeps a role and its bullets together across a PDF page break.
      return (
        `<div style="margin:0 0 8px;page-break-inside:avoid;break-inside:avoid;">` +
        `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">` +
        `<h3 style="margin:0;font-size:13px;font-weight:700;color:${p.text};">${heading}</h3>` +
        dates +
        `</div>` +
        bulletList +
        `</div>`
      )
    })
    .filter(Boolean)

  return rendered.join("")
}

function renderEducation(entries: ImprovedContent["education"], p: StylePreset): string {
  const lines = asArray<ImprovedContent["education"][number]>(entries)
    .map((entry) => {
      const main = joinParts([entry?.degree, entry?.school], " &mdash; ")
      if (!main) return ""
      const year = nonEmpty(entry?.year) ? ` (${escapeHtml(entry.year.trim())})` : ""
      return `<p style="margin:0 0 4px;font-size:11px;color:${p.text};page-break-inside:avoid;break-inside:avoid;">${main}${year}</p>`
    })
    .filter(Boolean)

  return lines.join("")
}

function renderSkills(skills: string[], p: StylePreset): string {
  const list = asArray<string>(skills).filter(nonEmpty).map((s) => s.trim())
  if (list.length === 0) return ""

  switch (p.skillLayout) {
    case "chips":
      // Chips are separated by a LITERAL "·" text node, not by CSS gap alone. An ATS reads the
      // text layer, where visual spacing does not exist: gap-only chips extract as
      // "Google Analytics Mailchimp Canva WordPress" — one unsegmentable run the parser cannot
      // split back into skills. The separator makes the boundary survive text extraction.
      return (
        `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">` +
        list
          .map(
            (s) =>
              `<span style="display:inline-block;background:${p.skillBackground};color:${p.headerBg};` +
              `padding:3px 10px;border-radius:${p.cornerRadius};font-size:11px;">${escapeHtml(s)}</span>`,
          )
          .join(`<span style="font-size:11px;color:${p.separator};" aria-hidden="true">&middot;</span>`) +
        `</div>`
      )
    case "comma-list":
    default:
      // A plain separated line — no bullet glyphs, which ATS parsers mangle.
      return `<p style="margin:0;font-size:11px;line-height:1.6;color:${p.text};">${list.map((s) => escapeHtml(s)).join(", ")}</p>`
  }
}

function renderCertifications(entries: ImprovedContent["certifications"], p: StylePreset): string {
  const lines = asArray<NonNullable<ImprovedContent["certifications"]>[number]>(entries)
    .map((entry) => {
      const main = joinParts([entry?.name, entry?.issuer], " &mdash; ")
      if (!main) return ""
      const year = nonEmpty(entry?.year) ? ` (${escapeHtml(entry.year!.trim())})` : ""
      return `<p style="margin:0 0 4px;font-size:11px;color:${p.text};page-break-inside:avoid;break-inside:avoid;">${main}${year}</p>`
    })
    .filter(Boolean)

  return lines.join("")
}

function renderLanguages(entries: ImprovedContent["languages"], p: StylePreset): string {
  const items = asArray<NonNullable<ImprovedContent["languages"]>[number]>(entries)
    .map((entry) => {
      if (!nonEmpty(entry?.language)) return ""
      const language = escapeHtml(entry.language.trim())
      return nonEmpty(entry?.proficiency) ? `${language} (${escapeHtml(entry.proficiency!.trim())})` : language
    })
    .filter(Boolean)
  if (items.length === 0) return ""

  // A plain separated line — no bullet glyphs, which ATS parsers mangle.
  return `<p style="margin:0;font-size:11px;line-height:1.6;color:${p.text};">${items.join(", ")}</p>`
}

function renderProjects(entries: ImprovedContent["projects"], p: StylePreset): string {
  const rendered = asArray<NonNullable<ImprovedContent["projects"]>[number]>(entries)
    .map((entry) => {
      const name = nonEmpty(entry?.name) ? escapeHtml(entry.name.trim()) : ""
      const bullets = asArray<string>(entry?.bullets).filter(nonEmpty)
      const hasDescription = nonEmpty(entry?.description)
      if (!name && !hasDescription && bullets.length === 0) return ""

      const heading = name
        ? `<h3 style="margin:0;font-size:13px;font-weight:700;color:${p.text};">${name}</h3>`
        : ""
      const description = hasDescription
        ? `<p style="margin:2px 0 0;font-size:11px;line-height:1.4;color:${p.text};">${escapeHtml(entry.description!.trim())}</p>`
        : ""
      const bulletList = bullets.length > 0
        ? `<ul style="margin:4px 0 0 18px;padding:0;font-size:11px;line-height:1.4;color:${p.text};">` +
          bullets.map((b) => `<li style="margin-bottom:${p.bulletSpacing};">${escapeHtml(b.trim())}</li>`).join("") +
          `</ul>`
        : ""

      // page-break-inside:avoid keeps a project's name and detail together across a page break.
      return (
        `<div style="margin:0 0 8px;page-break-inside:avoid;break-inside:avoid;">` +
        heading +
        description +
        bulletList +
        `</div>`
      )
    })
    .filter(Boolean)

  return rendered.join("")
}

// ─── Document shell ───────────────────────────────────────────────────────────

/**
 * Wrap the rendered body in a complete A4 document.
 *
 * The style marker on line 2 is the contract the PDF route and telemetry read to know which
 * preset produced the document. `<title>` carries the candidate's name because the prompt
 * rules forbid a visible "Resume"/"CV" heading anywhere in the body — the document only
 * names itself in the browser tab.
 */
function htmlShell(args: {
  lang: string
  styleName: StyleName
  preset: StylePreset
  title: string
  body: string
}): string {
  const { lang, styleName, preset: p, title, body } = args
  return (
    `<!DOCTYPE html>\n` +
    `<!-- resume-style: ${styleName} -->\n` +
    `<html lang="${escapeHtml(lang)}">` +
    `<head>` +
    `<meta charset="UTF-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1.0">` +
    // AI Act Art. 50(2) — mark the output as AI-generated in machine-readable form.
    `<meta name="generator" content="ai-generated">` +
    `<title>${escapeHtml(title)}</title>` +
    `</head>` +
    `<body style="margin:0;padding:0;background:#FFFFFF;">` +
    `<div style="width:100%;min-height:1123px;box-sizing:border-box;background:#FFFFFF;` +
    `color:${p.text};font-family:${p.fontStack};font-size:11px;line-height:1.45;` +
    `display:flex;flex-direction:column;">` +
    body +
    `</div>` +
    `</body></html>`
  )
}

// ─── Entry point ──────────────────────────────────────────────────────────────

export function renderResumeHtml(input: RenderInput): string {
  const styleName = resolveStyleName(input.style)
  const preset = STYLE_PRESETS[styleName]
  const headings = headingsFor(input.language)
  const content = input.content

  const sections: string[] = []
  const push = (title: string, body: string) => {
    const rendered = renderSection(title, body, preset, sections.length === 0)
    if (rendered) sections.push(rendered)
  }

  push(headings.summary, renderSummary(content?.professionalSummary ?? "", preset))
  push(headings.experience, renderExperience(content?.experience, preset))
  push(headings.education, renderEducation(content?.education, preset))
  push(headings.skills, renderSkills(content?.skills ?? [], preset))
  push(headings.certifications, renderCertifications(content?.certifications, preset))
  push(headings.languages, renderLanguages(content?.languages, preset))
  push(headings.projects, renderProjects(content?.projects, preset))

  const rendered = renderHeader(input.contact, preset) + sections.join("")
  const body = input.sanitizeFragment ? input.sanitizeFragment(rendered) : rendered

  return htmlShell({
    lang: input.language,
    styleName,
    preset,
    title: input.contact.fullName,
    body,
  })
}
