/**
 * Deterministic resume "Quick-Check" scorer — NO LLM, €0 per run.
 *
 * This is the free tier that sits in front of the paywall. Every competitor
 * (Jobscan/Teal/Rezi/Resume Worded) shows a free score instantly; an unknown
 * PT merchant asking for card details before any value bounces ~95% of cold
 * traffic. This gives a fast, honest, rule-based 0–100 score + top weaknesses,
 * then upsells hard to the paid 12-criteria AI report.
 *
 * All checks are regex/keyword based and run in microseconds. Scores are
 * intentionally calibrated a touch below the AI report so the paid product is
 * clearly the upgrade.
 */

export interface QuickCheckInput {
  resumeText: string
  targetRole?: string
  jobDescription?: string
}

export interface QuickCheckFinding {
  /** machine id, stable for i18n / analytics */
  id: string
  /** 0–100 sub-score for this dimension */
  score: number
  /** short label */
  label: string
  /** one actionable sentence */
  detail: string
}

export interface QuickCheckResult {
  score: number // 0–100 overall
  findings: QuickCheckFinding[] // all, sorted worst-first
  topWeaknesses: QuickCheckFinding[] // worst 3
  jdMatch?: { matched: number; total: number; missing: string[] }
  wordCount: number
}

// --- Lexicons -------------------------------------------------------------

// Strong action verbs (past tense — most bullets describe past roles).
// Kept broad; we only need a *ratio*, not precision.
const ACTION_VERBS = [
  "led", "lead", "managed", "built", "created", "developed", "designed",
  "launched", "drove", "delivered", "improved", "increased", "reduced",
  "achieved", "spearheaded", "orchestrated", "implemented", "established",
  "optimized", "streamlined", "automated", "engineered", "architected",
  "negotiated", "analyzed", "generated", "produced", "directed", "coordinated",
  "founded", "grew", "scaled", "saved", "shipped", "mentored", "trained",
  "presented", "researched", "tested", "deployed", "maintained", "supported",
  "collaborated", "partnered", "executed", "planned", "transformed", "modernized",
]

// Pre-computed once; ACTION_VERBS never changes between calls.
const VERB_SET = new Set(ACTION_VERBS)

// Standard resume section headings (lowercased substrings).
const SECTION_PATTERNS: { id: string; label: string; patterns: RegExp[] }[] = [
  { id: "experience", label: "Work experience", patterns: [/experience/i, /employment history/i, /work history/i, /profiss?ional/i] },
  { id: "education", label: "Education", patterns: [/education/i, /academic/i, /formação/i] },
  { id: "skills", label: "Skills", patterns: [/^skills/i, /technical skills/i, /core competencies/i, /compet[iê]nc/i] },
  { id: "summary", label: "Professional summary", patterns: [/summary/i, /objective/i, /profile/i, /about me/i, /resumo/i] },
  { id: "contact", label: "Contact information", patterns: [/@/, /\+?\d[\d\s().-]{6,}/] },
]

function hasSection(text: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(text))
}

// Bullet markers: lines starting with -, *, •, ‣, ◦, ▪, or digit. (1)
function isBulletLine(line: string): boolean {
  const trimmed = line.trim()
  return /^\s*([-*•‣◦▪]|(\d+[.)]))\s+/.test(trimmed) || /^\s*[-•*]\s+/.test(line)
}

// Count number-like evidence in a line: digits, %, $, €, currency, "x" multipliers.
function hasMetric(line: string): boolean {
  return /(\d+(\.\d+)?\s*%|\$\s?\d|\€\s?\d|\d+\s?x\b|\b\d{2,}\b|rank\s*\d|top\s*\d)/i.test(line)
}

// Extract candidate keywords from a JD: capitalized words/acronyms + known skill
// tokens, length-filtered, stop-worded.
const STOPWORDS = new Set([
  "the", "and", "for", "with", "you", "are", "our", "will", "this", "that",
  "have", "from", "your", "all", "any", "can", "who", "what", "when", "must",
  "should", "into", "their", "they", "them", "but", "not", "than", "then",
  "able", "etc", "may", "per", "via", "such", "each", "both", "more", "less",
])

function extractJdKeywords(jd: string): string[] {
  // Tokens >= 4 chars OR known acronyms (2–3 upper), alphanumeric, not stopword.
  const raw = jd
    .toLowerCase()
    .split(/[^a-z0-9+#.\-]+/i)
    .filter(Boolean)
  const freq = new Map<string, number>()
  for (const tok of raw) {
    const t = tok.replace(/[.;,:]+$/, "")
    if (t.length < 4 && !/^[A-Z]{2,3}$/.test(tok)) continue
    if (STOPWORDS.has(t)) continue
    if (/^\d+$/.test(t)) continue
    freq.set(t, (freq.get(t) ?? 0) + 1)
  }
  // Keep keywords appearing at least once, cap to top 25 by frequency.
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([k]) => k)
}

// --- Individual checks ----------------------------------------------------

function checkLength(words: number): QuickCheckFinding {
  // Ideal resume: ~300–700 words (1–2 pages). Penalize both ends.
  let score: number
  let detail: string
  if (words < 150) {
    score = 20
    detail = "Your resume is very short — likely missing detail. Aim for 300–700 words across 1–2 pages."
  } else if (words < 250) {
    score = 55
    detail = "Resume is on the short side. Add measurable achievements under each role."
  } else if (words <= 750) {
    score = 95
    detail = "Length is in the ideal range (1–2 pages)."
  } else if (words <= 1000) {
    score = 70
    detail = "Slightly long. Trim older or less relevant roles to keep it under 2 pages."
  } else {
    score = 40
    detail = "Resume is too long for most roles. Cut to 2 pages max, prioritize recent impact."
  }
  return { id: "length", score, label: "Length", detail }
}

function checkSections(text: string): QuickCheckFinding {
  const present: typeof SECTION_PATTERNS = []
  const missing: string[] = []
  for (const s of SECTION_PATTERNS) {
    if (hasSection(text, s.patterns)) present.push(s)
    else missing.push(s.label)
  }
  const ratio = present.length / SECTION_PATTERNS.length
  const score = Math.round(ratio * 100)
  const detail =
    missing.length === 0
      ? "All key sections detected (experience, education, skills, summary, contact)."
      : `Missing standard section(s): ${missing.slice(0, 3).join(", ")}. ATS parsers look for these headings.`
  return { id: "sections", score, label: "Section structure", detail }
}

function checkActionVerbs(bullets: string[]): QuickCheckFinding {
  const bulletCount = Math.max(bullets.length, 1)
  let withVerb = 0
  for (const b of bullets) {
    // Strip leading bullet marker ("- ", "* ", "• ", "1. ") before reading the
    // first word, otherwise the marker is seen as the verb.
    const stripped = b.trim().replace(/^([-*•‣◦▪]|(\d+[.)]))\s+/, "")
    const first = stripped.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, "")
    if (first && VERB_SET.has(first)) withVerb++
  }
  const ratio = withVerb / bulletCount
  const score = Math.round(ratio * 100)
  const detail =
    bullets.length < 3
      ? "Too few bullet points to assess. Write 3–5 achievement bullets per role."
      : ratio > 0.6
        ? "Strong action-verb usage at the start of your bullets."
        : "Start more bullets with strong action verbs (Led, Built, Improved) instead of 'Responsible for...'."
  return { id: "action_verbs", score, label: "Action verbs", detail }
}

function checkQuantification(bullets: string[]): QuickCheckFinding {
  const bulletCount = Math.max(bullets.length, 1)
  let withMetric = 0
  for (const b of bullets) if (hasMetric(b)) withMetric++
  const ratio = withMetric / bulletCount
  const score = Math.round(ratio * 100)
  const detail =
    bullets.length < 3
      ? "Add measurable results to each bullet (%, $, time saved, scale)."
      : ratio > 0.5
        ? "Good use of numbers and metrics in your achievements."
        : "Quantify more achievements — add %, $, or volume to show impact (e.g. 'reduced costs by 20%')."
  return { id: "quantification", score, label: "Quantified results", detail }
}

function checkJdMatch(resumeLower: string, jd?: string): QuickCheckFinding & { matched: number; total: number; missing: string[] } {
  if (!jd || jd.trim().length < 20) {
    return {
      id: "jd_match",
      score: 0,
      label: "Job-description match",
      detail: "Paste the job description for a keyword-match check (paid report includes full keyword gap analysis).",
      matched: 0,
      total: 0,
      missing: [],
    }
  }
  const keywords = extractJdKeywords(jd)
  const matched: string[] = []
  const missing: string[] = []
  for (const kw of keywords) {
    if (resumeLower.includes(kw)) matched.push(kw)
    else missing.push(kw)
  }
  const ratio = keywords.length ? matched.length / keywords.length : 0
  const score = Math.round(ratio * 100)
  const detail =
    missing.length === 0
      ? "Your resume contains all detected job-description keywords."
      : `${missing.length} of ${keywords.length} key terms from the job description are missing — add the most relevant ones.`
  return { id: "jd_match", score, label: "Job-description match", detail, matched: matched.length, total: keywords.length, missing }
}

function checkContact(text: string): QuickCheckFinding {
  const hasEmail = /\S+@\S+\.\S+/.test(text)
  const hasPhone = /\+?\d[\d\s().-]{6,}\d/.test(text)
  let score = 0
  if (hasEmail) score += 50
  if (hasPhone) score += 50
  const detail =
    hasEmail && hasPhone
      ? "Email and phone both present."
      : hasEmail
        ? "Phone number not detected — add one so recruiters can reach you directly."
        : hasPhone
          ? "Email not detected — add a professional email address."
          : "No email or phone detected — recruiters need contact details at the top."
  return { id: "contact", score, label: "Contact details", detail }
}

// ATS red flags: pipes/tables (|), heavy symbols, links.
function checkAtsHygiene(text: string): QuickCheckFinding {
  const tablePipes = (text.match(/\|/g) || []).length
  const specialHeavy = (text.match(/[★►■◆●▲]/g) || []).length
  const longUrls = (text.match(/https?:\/\/\S{20,}/g) || []).length
  const flags = tablePipes + specialHeavy + longUrls
  // Each flag docks points; ~0 flags = 100.
  const score = Math.max(0, 100 - flags * 15)
  const problems: string[] = []
  if (tablePipes > 0) problems.push("table-like layout (pipes)")
  if (specialHeavy > 0) problems.push("decorative symbols")
  if (longUrls > 0) problems.push("long raw URLs")
  const detail =
    problems.length === 0
      ? "No obvious ATS red flags (tables/symbols/long URLs)."
      : `ATS may struggle with: ${problems.join(", ")}. Use plain text and standard headings.`
  return { id: "ats_hygiene", score, label: "ATS readability", detail }
}

// Weighted overall: quantification + sections + action verbs carry most weight.
const WEIGHTS: Record<string, number> = {
  length: 1,
  sections: 1.3,
  action_verbs: 1.3,
  quantification: 1.5,
  contact: 0.7,
  ats_hygiene: 1,
  jd_match: 1.2,
}

// --- Main -----------------------------------------------------------------

export function quickCheckScore(input: QuickCheckInput): QuickCheckResult {
  const text = (input.resumeText || "").trim()
  const words = text ? text.split(/\s+/).filter(Boolean) : []
  const wordCount = words.length
  const lines = text.split(/\n/)
  const resumeLower = text.toLowerCase()
  const bullets = lines.filter(isBulletLine)

  const findings: QuickCheckFinding[] = [
    checkLength(wordCount),
    checkSections(text),
    checkActionVerbs(bullets),
    checkQuantification(bullets),
    checkContact(text),
    checkAtsHygiene(text),
  ]

  const jd = checkJdMatch(resumeLower, input.jobDescription)
  // Only include JD match in the overall score when a JD was provided,
  // otherwise it would unfairly drag the average down.
  if (jd.total > 0) {
    findings.push({ id: jd.id, score: jd.score, label: jd.label, detail: jd.detail })
  }

  const weightedSum = findings.reduce((acc, f) => acc + f.score * (WEIGHTS[f.id] ?? 1), 0)
  const weightTotal = findings.reduce((acc, f) => acc + (WEIGHTS[f.id] ?? 1), 0)
  const score = Math.round(weightedSum / weightTotal)

  const sorted = [...findings].sort((a, b) => a.score - b.score)
  const topWeaknesses = sorted.filter((f) => f.score < 80).slice(0, 3)
  // Fallback: if everything scored high, surface the lowest 2 as "polish" tips.
  const weaknesses = topWeaknesses.length > 0 ? topWeaknesses : sorted.slice(0, 2)

  return {
    score: Math.max(0, Math.min(100, score)),
    findings: sorted,
    topWeaknesses: weaknesses,
    jdMatch: jd.total > 0 ? { matched: jd.matched, total: jd.total, missing: jd.missing } : undefined,
    wordCount,
  }
}
