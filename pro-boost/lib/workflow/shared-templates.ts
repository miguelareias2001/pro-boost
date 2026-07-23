/**
 * Shared templates, language utilities, and criterion mappings
 * used by both resume-generation.ts and content-improver.ts.
 *
 * Single source of truth — import from here, do NOT duplicate.
 */

// ─── Language utilities ────────────────────────────────────────────

const LANGUAGE_NAMES: Record<string, string> = {
  pt: "Portuguese",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  en: "English",
}

/** Human-readable language name from code. Defaults to "English". */
export function getLanguageName(code: string): string {
  return LANGUAGE_NAMES[code] ?? "English"
}

/** Language detection keyword lists for resume AND job-description scanning.
 *  Each language mixes resume-specific vocabulary with JD-typical words
 *  (requirements/responsibilities/"we are looking for"), kept discriminative
 *  between close languages (pt vs es) — shared words like "requisitos" are omitted. */
const LANGUAGE_KEYWORDS: Record<string, string[]> = {
  pt: ["experiência", "formação", "competências", "profissional", "trabalho", "educação", "resumo", "habilidades", "procuramos", "funções", "oferecemos", "conhecimentos"],
  es: ["experiencia", "formación", "competencias", "profesional", "trabajo", "educación", "resumen", "habilidades", "buscamos", "funciones", "ofrecemos", "conocimientos", "puesto"],
  fr: ["expérience", "formation", "compétences", "professionnel", "travail", "éducation", "résumé", "exigences", "responsabilités", "poste", "recherchons", "missions"],
  de: ["erfahrung", "bildung", "kenntnisse", "berufserfahrung", "zusammenfassung", "fähigkeiten", "anforderungen", "aufgaben", "stelle", "wir suchen"],
  it: ["esperienza", "formazione", "competenze", "professionale", "lavoro", "istruzione", "requisiti", "responsabilità", "cerchiamo", "posizione"],
}

/** Detected language code type. */
export type DetectedLanguage = "pt" | "en" | "es" | "fr" | "de" | "it"

/** Detect language from resume text using weighted keyword scoring.
 *  Header (first 500 chars) counts 1×, body (remainder) counts 0.3×.
 *  Handles mixed-language resumes where contact info is in English
 *  but experience is in another language. Returns "en" as default. */
export function detectLanguage(text: string): DetectedLanguage {
  const lower = text.toLowerCase()
  const header = lower.slice(0, 500)
  const body = lower.slice(500)

  const scoreRegion = (words: string[], region: string, weight: number) =>
    words.reduce((acc, w) => acc + (region.includes(w) ? weight : 0), 0)

  const scores: Record<string, number> = {}
  for (const lang of Object.keys(LANGUAGE_KEYWORDS)) {
    scores[lang] = scoreRegion(LANGUAGE_KEYWORDS[lang], header, 1) + scoreRegion(LANGUAGE_KEYWORDS[lang], body, 0.3)
  }
  const best = Object.entries(scores).sort(([, a], [, b]) => b - a)[0]
  return best[1] >= 2 ? best[0] as DetectedLanguage : "en"
}

/**
 * Placeholder the model must emit instead of inventing a number.
 *
 * A missing metric used to be handled by "omit it entirely", which hid the gap: the candidate
 * never learned that the bullet needed a number, and the model was left with a standing
 * temptation to fill the slot with something plausible. A visible marker is both the honest
 * output and the cheaper instruction to follow.
 *
 * Lives here (not in content-improver) because the /form gap-fill UI needs it client-side,
 * and content-improver pulls the server-only AI client into any bundle that imports it.
 */
const METRIC_MARKERS: Record<string, string> = {
  en: "[add metric]",
  pt: "[adicionar métrica]",
  es: "[añadir métrica]",
  fr: "[ajouter une métrique]",
  de: "[Kennzahl ergänzen]",
  it: "[aggiungi una metrica]",
}

export function metricMarkerFor(language: string | undefined): string {
  return METRIC_MARKERS[(language || "en").slice(0, 2).toLowerCase()] ?? METRIC_MARKERS.en
}

/** Every localized marker value — the gap scanner must match all of them, since the
 *  output language (and thus the marker) is decided upstream of the scan. */
export const ALL_METRIC_MARKERS: readonly string[] = Object.values(METRIC_MARKERS)

/** Languages the output is fully audited in; everything else is best-effort (spec §4). */
export const GUARANTEED_OUTPUT_LANGUAGES: ReadonlyArray<DetectedLanguage> = ["pt", "en"]

/** The output language for the whole pipeline (eval feedback, improved content,
 *  rendered resume, gap markers) is the language of the JOB DESCRIPTION — the
 *  resume is translated toward the vacancy, not the other way around (spec §4).
 *  A user-provided override wins when it is a language we can name. */
export function resolveOutputLanguage(jobDescription: string, override?: string): DetectedLanguage {
  const normalized = (override || "").slice(0, 2).toLowerCase()
  if (normalized && normalized in LANGUAGE_NAMES) return normalized as DetectedLanguage
  return detectLanguage(jobDescription || "")
}

const SECTION_HEADINGS: Record<string, string> = {
  pt: '"Resumo Profissional", "Experiência", "Formação", "Competências"',
  es: '"Resumen Profesional", "Experiencia", "Educación", "Habilidades"',
  fr: '"Résumé Professionnel", "Expérience", "Formation", "Compétences"',
  de: '"Professionelle Zusammenfassung", "Berufserfahrung", "Bildung", "Fähigkeiten"',
  it: '"Profilo Professionale", "Esperienza", "Istruzione", "Competenze"',
  en: '"Professional Summary", "Experience", "Education", "Skills"',
}

/** Localised section-heading list for prompts. Defaults to English. */
export function getSectionHeadings(code: string): string {
  return SECTION_HEADINGS[code] ?? SECTION_HEADINGS.en
}

// ─── Style extraction utilities ────────────────────────────────────

/** Known style names for resume generation. */
export const VALID_STYLE_NAMES = ["modern", "classic", "creative", "minimal", "corporate", "vibrant"] as const

/** Regex to extract resume style from HTML comment. Single source of truth. */
const STYLE_COMMENT_REGEX = /<!--\s*resume-style:\s*(\w+)\s*-->/i

/** Stricter regex that only matches known style names. */
const STRICT_STYLE_COMMENT_REGEX = /<!--\s*resume-style:\s*(modern|classic|creative|minimal|corporate|vibrant)\s*-->/i

/** Extracts the resume style name from an HTML comment (e.g. <!-- resume-style: modern -->).
 *  Normalizes to lowercase and validates against known style names.
 *  Returns undefined if no style comment is found or the style name is invalid. */
export function extractStyleFromHtml(html: string): string | undefined {
  const match = html.match(STYLE_COMMENT_REGEX)
  if (!match) return undefined
  const normalized = match[1].toLowerCase()
  return VALID_STYLE_NAMES.includes(normalized as typeof VALID_STYLE_NAMES[number])
    ? normalized
    : undefined
}

/** Checks whether the HTML contains a valid style comment with a known style name. */
export function hasValidStyleComment(html: string): boolean {
  return STRICT_STYLE_COMMENT_REGEX.test(html)
}

/** Result of format metadata detection — both the metadata string and extracted style. */
export interface FormatMetadataResult {
  metadata: string
  style: string | undefined
}

/** Detects structural properties from generated HTML and extracts the style name.
 *  Returns both in a single pass to avoid parsing the same HTML twice. */
export function detectFormatMetadata(html: string): FormatMetadataResult {
  const isSingleColumn = !/<table[\s>]/i.test(html) && !/col(?:span|group)/i.test(html)
  const hasWebSafeFont = /Arial|Helvetica|Georgia|Calibri|Times New Roman|Verdana/i.test(html)
  const fontMatch = html.match(/font-family:\s*([^;"}]+)/i)
  const font = fontMatch ? fontMatch[1].trim().split(",")[0].trim().replace(/['"]/g, "") : "sans-serif"

  const sectionHeadings: string[] = []
  const headingRegex = /<h[1-6][^>]*>([^<]+)<\/h[1-6]>/gi
  let headingMatch: RegExpExecArray | null
  while ((headingMatch = headingRegex.exec(html)) !== null) {
    sectionHeadings.push(headingMatch[1].trim())
  }

  const hasDateRange = /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}\s*[-–—]\s*(Present|\d{4})/i.test(html)
  const hasBulletPoints = /<li[\s>]/i.test(html)
  const hasContactInfo = /@|tel|linkedin|github/i.test(html)
  // Detect if contact info is in a header/banner element (acceptable placement)
  const contactInHeader = /<header[^>]*>[\s\S]*?(@|tel:|linkedin|github)[\s\S]*?<\/header>/i.test(html)
    || /<div[^>]*(?:header|banner|top-bar|contact-bar)[^>]*>[\s\S]*?(@|tel:|linkedin|github)[\s\S]*?<\/div>/i.test(html)
    || /<div[^>]*style="[^"]*background[^"]*"[\s\S]*?(@|tel:|linkedin|github)[\s\S]*?<\/div>/i.test(html)
  const style = extractStyleFromHtml(html)

  let contactStatus: string
  if (!hasContactInfo) {
    contactStatus = "Missing or in header/footer"
  } else if (contactInHeader) {
    contactStatus = "Present in styled header/banner (acceptable — visually prominent, not merged with body content)"
  } else {
    contactStatus = "Present in body"
  }

  const metadata = [
    "=== RESUME FORMAT METADATA ===",
    `LAYOUT: ${isSingleColumn ? "Single-column, no tables/graphics" : "Multi-column or table-based"}`,
    `FONT: ${hasWebSafeFont ? `Web-safe (${font})` : `Non-standard (${font})`}`,
    `SECTIONS: ${sectionHeadings.length > 0 ? sectionHeadings.join(", ") : "Standard"}`,
    `DATE_FORMAT: ${hasDateRange ? "MMM YYYY - Present / MMM YYYY" : "Free-form"}`,
    `BULLETS: ${hasBulletPoints ? "Proper <li> bullets" : "Plain text or missing"}`,
    `CONTACT: ${contactStatus}`,
    `STYLE: ${style ?? "unknown"}`,
    "=== END FORMAT METADATA ===",
  ].join("\n")

  return { metadata, style }
}

// ─── Criterion fix templates ───────────────────────────────────────

/**
 * Per-criterion action templates used in evaluation→generation feedback loop.
 * resume-generation.ts version (more detailed) is the canonical superset.
 */
export const CRITERION_FIX_TEMPLATES: Record<string, string> = {
  keyword_alignment: "Extract exact terminology from job description. Place keywords in achievement context (not lists). Add hard skills, soft skills, and industry terminology. Use full certification names. Where the source evidences it, surface modern/AI tooling terminology (AI tools, automation, cloud, CI/CD).",
  skills_evidence: "Every skill in Skills section must be proven in Experience bullets. Aim for 60% hard/40% soft skills. Remove unproven skills. Add proficiency level context.",
  quantification_metrics: "Add specific numbers, percentages, or scale indicators to bullets that currently lack them. Use ONLY numbers present in the source data — do not invent figures.",
  ats_parsing: "Ensure single-column layout. Use standard section headings. Web-safe fonts only (Arial, Calibri, Georgia). No tables/graphics. Contact info in body, not headers/footers.",
  format_readability: "Set line-height to 1.35, normalize all bullet symbols to plain dashes or dots, ensure consistent font-size hierarchy throughout. 1 page for 0-7 years experience, 2 pages for 8+ years. Past tense for previous roles, present tense only for the current one; consistent date formats and punctuation. Trim low-impact and repetitive content — every word must earn its place.",
  achievement_language: "Rewrite duty-language bullets as: [strong verb] + [what you did] + [measurable result]. Every bullet must start with a power verb (Led, Drove, Built, Cut, Grew, etc.).",
  role_relevance: "Tailor Professional Summary to target role. Prioritize relevant experience. Address job requirements explicitly. Remove minimally relevant content. Display degrees and certifications relevant to the role prominently, with dates.",
  professional_brand: "Refine the Professional Summary using ONLY facts present in the source resume: lead with the candidate's actual professional title/identity and source-stated value. Tighten phrasing — never invent metrics, achievements, or experience claims the source does not contain.",
}

// ─── Shared criteria weights ───────────────────────────────────────

// 12 -> 8 consolidation (spec §5): ai_literacy folded into keyword_alignment,
// education_credentials into role_relevance, consistency_detail + brevity_impact
// into format_readability. The three standalone low-weight criteria were noise
// that only added latency and score variance.
export const CRITERIA_WEIGHTS: Record<string, number> = {
  keyword_alignment: 20,
  skills_evidence: 15,
  quantification_metrics: 14,
  ats_parsing: 12,
  format_readability: 12,
  role_relevance: 12,
  achievement_language: 9,
  professional_brand: 6,
}

/**
 * Single source of truth for the criteria count used in marketing/UI copy.
 * Bind all "scored across N criteria" copy to this so it can never drift
 * from the engine — never hardcode the number in copy.
 */
export const CRITERIA_COUNT = Object.keys(CRITERIA_WEIGHTS).length
