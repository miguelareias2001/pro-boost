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

// ─── Deterministic localization of closed-set factual fields ───────

/**
 * Why any of this exists: the factual sections (per-job dates, education, languages) are taken
 * from /form and written STRAIGHT to the renderer, bypassing the improver entirely
 * (resume-generation.applyFactualOverrides). Whatever the improver translated there is
 * discarded, so a Portuguese CV against an English vacancy shipped "Setembro 2023 – Presente"
 * and "Português (língua materna)" inside an otherwise English document. Prompting cannot fix a
 * field the prompt never touches — these are closed sets, so they are mapped in code.
 */

const MONTH_NAMES: Record<DetectedLanguage, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  pt: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
  it: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
}

/** The "still in this role" token, per output language. */
const PRESENT_WORDS: Record<DetectedLanguage, string> = {
  en: "Present",
  pt: "Presente",
  es: "Actualidad",
  fr: "Présent",
  de: "Heute",
  it: "Presente",
}

const PRESENT_ALIASES = [
  "present", "presente", "actualidad", "actualmente", "atual", "atualmente", "hoje",
  "present day", "présent", "aujourd'hui", "heute", "laufend", "attuale", "current", "now", "ongoing",
]

/** Strip accents and case so "março", "Marzo" and "MARÇO" all key the same entry. */
function foldToken(token: string): string {
  return token.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
}

/** folded month token (full name and 3-letter abbreviation) → month index 0-11. */
const MONTH_INDEX: Map<string, number> = (() => {
  const map = new Map<string, number>()
  for (const names of Object.values(MONTH_NAMES)) {
    names.forEach((name, index) => {
      const folded = foldToken(name)
      // First writer wins, which only matters for the handful of ambiguous 3-letter prefixes
      // (French "jui" is both juin and juillet); full names are unambiguous everywhere.
      if (!map.has(folded)) map.set(folded, index)
      const abbrev = folded.slice(0, 3)
      if (!map.has(abbrev)) map.set(abbrev, index)
    })
  }
  return map
})()

const PRESENT_TOKENS = new Set(PRESENT_ALIASES.map(foldToken))

function targetLanguage(language: string | undefined): DetectedLanguage {
  const code = (language || "en").slice(0, 2).toLowerCase()
  return (code in MONTH_NAMES ? code : "en") as DetectedLanguage
}

/**
 * Rewrite month names and the "Present" token of a free-text date range into `language`.
 *
 * Word-token level: anything that is not a recognised month or present-word (numbers, dashes,
 * "de", "–") passes through untouched, so "09/2023 - Present" and "Sept. 2023 — atualmente"
 * both survive with only the parts that have a translation replaced. An abbreviated month stays
 * abbreviated ("Set 2023" → "Sep 2023"), so the user's own date formatting is preserved and only
 * its language changes.
 */
export function localizeDateString(text: string, language: string | undefined): string {
  if (!text) return text
  const lang = targetLanguage(language)
  const months = MONTH_NAMES[lang]
  const present = PRESENT_WORDS[lang]
  // Multi-word present aliases ("aujourd'hui" is one token, "present day" is two) are matched
  // before the per-token pass.
  const withPresent = text.replace(/\b(present day|dias de hoje|até à data|hasta la actualidad)\b/gi, present)
  return withPresent.replace(/[\p{L}][\p{L}.']*/gu, (token) => {
    const bare = token.replace(/\.$/, "")
    const folded = foldToken(bare)
    if (PRESENT_TOKENS.has(folded)) return present
    const monthIndex = MONTH_INDEX.get(folded)
    if (monthIndex === undefined) return token
    const full = months[monthIndex]
    // Was the source token an abbreviation? Then answer with one, keeping the trailing dot.
    if (bare.length > 4 || bare.length >= full.length) return full
    return full.slice(0, 3) + (token.endsWith(".") ? "." : "")
  })
}

/** Language names the resume's Languages section can carry, keyed by ISO code. */
const LANGUAGE_LABELS: Record<DetectedLanguage, Record<string, string>> = {
  en: { pt: "Portuguese", en: "English", es: "Spanish", fr: "French", de: "German", it: "Italian", nl: "Dutch", ru: "Russian", zh: "Chinese", ja: "Japanese", ar: "Arabic", pl: "Polish" },
  pt: { pt: "Português", en: "Inglês", es: "Espanhol", fr: "Francês", de: "Alemão", it: "Italiano", nl: "Neerlandês", ru: "Russo", zh: "Chinês", ja: "Japonês", ar: "Árabe", pl: "Polaco" },
  es: { pt: "Portugués", en: "Inglés", es: "Español", fr: "Francés", de: "Alemán", it: "Italiano", nl: "Neerlandés", ru: "Ruso", zh: "Chino", ja: "Japonés", ar: "Árabe", pl: "Polaco" },
  fr: { pt: "Portugais", en: "Anglais", es: "Espagnol", fr: "Français", de: "Allemand", it: "Italien", nl: "Néerlandais", ru: "Russe", zh: "Chinois", ja: "Japonais", ar: "Arabe", pl: "Polonais" },
  de: { pt: "Portugiesisch", en: "Englisch", es: "Spanisch", fr: "Französisch", de: "Deutsch", it: "Italienisch", nl: "Niederländisch", ru: "Russisch", zh: "Chinesisch", ja: "Japanisch", ar: "Arabisch", pl: "Polnisch" },
  it: { pt: "Portoghese", en: "Inglese", es: "Spagnolo", fr: "Francese", de: "Tedesco", it: "Italiano", nl: "Olandese", ru: "Russo", zh: "Cinese", ja: "Giapponese", ar: "Arabo", pl: "Polacco" },
}

/** Any spelling of a language name (in any of the six output languages) → ISO code. */
const LANGUAGE_CODE_BY_LABEL: Map<string, string> = (() => {
  const map = new Map<string, string>()
  for (const labels of Object.values(LANGUAGE_LABELS)) {
    for (const [code, label] of Object.entries(labels)) map.set(foldToken(label), code)
  }
  return map
})()

/** Proficiency levels, per output language, keyed by a canonical level id. */
const PROFICIENCY_LABELS: Record<DetectedLanguage, Record<string, string>> = {
  en: { native: "native", fluent: "fluent", advanced: "advanced", intermediate: "intermediate", basic: "basic" },
  pt: { native: "língua materna", fluent: "fluente", advanced: "avançado", intermediate: "intermédio", basic: "básico" },
  es: { native: "lengua materna", fluent: "fluido", advanced: "avanzado", intermediate: "intermedio", basic: "básico" },
  fr: { native: "langue maternelle", fluent: "courant", advanced: "avancé", intermediate: "intermédiaire", basic: "notions" },
  de: { native: "Muttersprache", fluent: "fließend", advanced: "fortgeschritten", intermediate: "mittel", basic: "Grundkenntnisse" },
  it: { native: "madrelingua", fluent: "fluente", advanced: "avanzato", intermediate: "intermedio", basic: "base" },
}

/** Any spelling of a proficiency level → canonical level id. */
const PROFICIENCY_BY_LABEL: Map<string, string> = (() => {
  const map = new Map<string, string>()
  for (const labels of Object.values(PROFICIENCY_LABELS)) {
    for (const [level, label] of Object.entries(labels)) map.set(foldToken(label), level)
  }
  // Spellings the tables above do not carry but resumes do.
  const extra: Record<string, string> = {
    "mother tongue": "native", "nativo": "native", "nativa": "native", "bilingual": "native",
    "proficient": "fluent", "full professional": "fluent", "professional": "advanced",
    "conversational": "intermediate", "beginner": "basic", "elementary": "basic",
    "iniciante": "basic", "principiante": "basic", "notions": "basic",
  }
  for (const [label, level] of Object.entries(extra)) map.set(foldToken(label), level)
  return map
})()

/** Rewrite a language name into `language`. Unrecognised names pass through unchanged. */
export function localizeLanguageName(name: string, language: string | undefined): string {
  const code = LANGUAGE_CODE_BY_LABEL.get(foldToken(name.trim()))
  return code ? LANGUAGE_LABELS[targetLanguage(language)][code] ?? name : name
}

/**
 * Rewrite a proficiency level into `language`. CEFR codes (A1–C2) and anything unrecognised
 * pass through unchanged — inventing a level is worse than leaving the source's word.
 */
export function localizeProficiency(proficiency: string, language: string | undefined): string {
  const raw = proficiency.trim()
  if (/^[abc][12]$/i.test(raw)) return raw.toUpperCase()
  const level = PROFICIENCY_BY_LABEL.get(foldToken(raw))
  return level ? PROFICIENCY_LABELS[targetLanguage(language)][level] ?? raw : raw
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
