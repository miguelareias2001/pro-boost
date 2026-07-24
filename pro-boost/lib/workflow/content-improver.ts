import { z } from "zod"
import { CONTENT_IMPROVEMENT_MODEL, IMPROVEMENT_REASONING_EFFORT, chatWithLogging, stripReasoningBlocks } from "@/lib/ai-client"
import type { EvaluationSummary } from "@/lib/evaluate/summary"
import type { FormData } from "@/lib/types"
import { logInfo, logError, logWarn } from "@/lib/logger"
import { CRITERION_FIX_TEMPLATES, CRITERIA_WEIGHTS, getLanguageName, metricMarkerFor } from "@/lib/workflow/shared-templates"


/**
 * Structured output from the content improvement step.
 * Contains improved resume content WITHOUT any HTML formatting.
 */
export interface ImprovedContent {
  professionalSummary: string
  experience: Array<{
    role: string
    company: string
    dates: string
    bullets: string[]
  }>
  education: Array<{
    degree: string
    school: string
    year: string
  }>
  skills: string[]
  certifications?: Array<{
    name: string
    issuer?: string
    year?: string
  }>
  languages?: Array<{
    language: string
    proficiency?: string
  }>
  projects?: Array<{
    name: string
    description?: string
    bullets?: string[]
  }>
}

/**
 * Zod schema for the model's JSON, with a safe default on every field.
 *
 * The model can return wrong shapes at two levels — a top-level field as a non-array, or a
 * single malformed entry inside an otherwise-valid array — and either used to crash the map/
 * reduce that follows. Each field `.catch()`es to an empty/fallback value so one bad entry (or
 * a wholesale wrong shape) degrades to nothing rather than throwing away the whole step. The
 * two dynamic fallbacks (summary and skills fall back to the candidate's form data) are why
 * this is a factory rather than a module constant.
 */
const stringArray = z.preprocess(
  (v) => (Array.isArray(v) ? v.filter((s) => typeof s === "string") : undefined),
  z.array(z.string()),
)

const experienceEntrySchema = z
  .object({
    role: z.string().catch(""),
    company: z.string().catch(""),
    dates: z.string().catch(""),
    bullets: stringArray.catch([]),
  })
  .catch({ role: "", company: "", dates: "", bullets: [] })

const educationEntrySchema = z
  .object({
    degree: z.string().catch(""),
    school: z.string().catch(""),
    year: z.string().catch(""),
  })
  .catch({ degree: "", school: "", year: "" })

const certificationEntrySchema = z
  .object({
    name: z.string().catch(""),
    issuer: z.string().optional().catch(undefined),
    year: z.string().optional().catch(undefined),
  })
  .catch({ name: "" })

const languageEntrySchema = z
  .object({
    language: z.string().catch(""),
    proficiency: z.string().optional().catch(undefined),
  })
  .catch({ language: "" })

const projectEntrySchema = z
  .object({
    name: z.string().catch(""),
    description: z.string().optional().catch(undefined),
    bullets: stringArray.optional().catch(undefined),
  })
  .catch({ name: "" })

/** Coerce an untrusted ImprovedContent-shaped value (LLM output or client request) into a
 *  safe shape. Malformed fields degrade to empty/fallback values instead of throwing. */
export function normalizeImprovedContent(raw: unknown, formData: FormData): ImprovedContent {
  return improvedContentSchema(formData).parse(raw) as ImprovedContent
}

function improvedContentSchema(formData: FormData) {
  return z
    .object({
      professionalSummary: z.string().catch(formData.professionalSummary || ""),
      experience: z.array(experienceEntrySchema).catch([]),
      education: z.array(educationEntrySchema).catch([]),
      skills: stringArray.catch(formData.skills || []),
      certifications: z.array(certificationEntrySchema).catch([]),
      languages: z.array(languageEntrySchema).catch([]),
      projects: z.array(projectEntrySchema).catch([]),
    })
    .catch({
      professionalSummary: formData.professionalSummary || "",
      experience: [],
      education: [],
      skills: formData.skills || [],
      certifications: [],
      languages: [],
      projects: [],
    })
}

export interface ContentImproverInput {
  formData: FormData
  evaluationContext: EvaluationSummary
  iteration: number
  maxIterations: number
  language?: string
}

interface QuantifiedClaim {
  raw: string
  /** True when this claim (number + unit) is supported by the source text. */
  foundIn: (sourceLower: string) => boolean
}

/**
 * Pull quantified claims out of text. Each claim knows how to verify itself against the
 * source: the number AND its unit must co-occur within a window, because checking the bare
 * number would false-positive on dates and phone numbers ("8" matching inside "2018").
 *
 * Conservative by design — only numbers attached to a unit (%, currency, years, headcount)
 * are flagged. A false positive here costs a wasted corrective call, so the bar is high.
 */
function extractQuantifiedClaims(text: string): QuantifiedClaim[] {
  const claims: QuantifiedClaim[] = []
  // Multipliers are matched as FULL WORDS only. Single letters (m/k/b) were tried and
  // rejected: "5 months" captures as "5m", and one letter then matches inside almost any
  // prose word, so a fabricated "$5M" would always find spurious support.
  const NUM = "(\\d[\\d,.]*)\\s*(million|billion|thousand|milhões|milhão|mil)?"
  const add = (re: RegExp, unitWords: string[]) => {
    for (const m of text.matchAll(re)) {
      const number = (m[1] ?? "").toLowerCase()
      if (!number) continue
      const multiplier = (m[2] ?? "").toLowerCase()
      claims.push({
        raw: m[0].trim(),
        foundIn: (src) => {
          // Scan EVERY occurrence of the number, not just the first — in a resume the first
          // hit usually sits inside an unrelated year. Window is bidirectional so "$5"
          // (symbol before) and "5%" (symbol after) both resolve.
          let idx = src.indexOf(number)
          while (idx !== -1) {
            const window = src.slice(Math.max(0, idx - 30), idx + number.length + 30)
            // Whole word only — "mil" would otherwise match inside "similar"/"million"/"family".
            if (multiplier && new RegExp(`\\b${multiplier}\\b`).test(window)) return true
            if (unitWords.some((u) => window.includes(u))) return true
            idx = src.indexOf(number, idx + number.length)
          }
          return false
        },
      })
    }
  }
  add(new RegExp(`${NUM}\\s*%`, "gi"), ["%"])
  add(new RegExp(`[$€]\\s*${NUM}`, "gi"), ["$", "€", "eur", "usd"])
  add(new RegExp(`${NUM}\\s*\\+?\\s*(?:years?|yrs?|anos?|años?|jahre?)`, "gi"), ["year", "yrs", "ano", "anos", "años", "jahr", "jahre"])
  add(new RegExp(`${NUM}\\s*\\+?\\s*(?:users?|customers?|clients?|people|team\\s*members?|employees?|utilizadores?|clientes?|pessoas)`, "gi"), ["user", "customer", "client", "people", "team", "employee", "membro", "cliente", "utilizador", "pessoa"])
  return claims
}

// Connector/filler words that carry no skill identity of their own — a composite skill's
// evidence lives in its content tokens, not in these.
const SKILL_STOPWORDS = new Set([
  "and", "or", "with", "of", "for", "in", "the", "using",
  "e", "de", "da", "do", "das", "dos", "em", "com", "para", "y", "et", "und",
])

// Split kept permissive for the symbols that spell tech names — "c#", "c++" and ".net"
// must survive as single tokens or they could never be matched against the source.
function skillTokens(skillLower: string): string[] {
  return skillLower.split(/[^a-z0-9#+.]+/).filter((t) => t.length > 1 && !SKILL_STOPWORDS.has(t))
}

/**
 * A skill is supported when the source text (or the user's own form skill list) evidences
 * it — as a whole phrase, or token-by-token for composites/rewordings. Token-by-token is
 * what catches the three observed fabrication shapes: an injected technology ("Kubernetes"),
 * a silent swap (JavaScript → TypeScript), and an attached proficiency level ("(Advanced)").
 */
function isSkillSupported(skill: string, sourceLower: string, formSkillsLower: string[]): boolean {
  const s = skill.trim().toLowerCase()
  if (!s) return true
  if (sourceLower.includes(s) || formSkillsLower.includes(s)) return true
  const tokens = skillTokens(s)
  if (tokens.length === 0) return true
  return tokens.every((t) => sourceLower.includes(t) || formSkillsLower.some((f) => f.includes(t)))
}

/**
 * The converse invariant: non-fabrication forbids ADDING what the source lacks — it never
 * licenses DROPPING what the source has. A form skill is covered when the output skill list
 * carries it: whole-phrase, or every content token somewhere across the list, which is what
 * lets the model regroup ("Git & CI/CD Pipelines" survives as "Git" + "CI/CD") without a
 * real skill silently disappearing from the candidate's CV.
 */
function isSkillCovered(formSkill: string, outputSkillsLower: string): boolean {
  const f = formSkill.trim().toLowerCase()
  if (!f) return true
  if (outputSkillsLower.includes(f)) return true
  const tokens = skillTokens(f)
  if (tokens.length === 0) return true
  return tokens.every((t) => outputSkillsLower.includes(t))
}

// Words that may sit between the comma and the gerund without changing what the clause is.
const CLAUSE_LEAD_INS = new Set(["and", "while", "thereby", "thus", "e", "enquanto", "assim"])
const GERUND = /^[\p{L}]+(?:ing|ando|endo|indo)$/iu

/**
 * Strip a decorative result clause from the end of a bullet.
 *
 * The model likes to close a bullet with an outcome it cannot support — ", improving delivery
 * predictability", ", supporting users", or a one-word stub like ", scaling." That is the same
 * fabrication the number guard catches, minus the number: an achievement claimed without
 * evidence. Unlike a mid-sentence edit this one is grammatically safe, because the cut lands on
 * a comma boundary — the bullet simply ends at the last thing the source supports.
 *
 * A closing clause that carries a figure or the metric marker is a substantiated (or
 * candidate-fillable) result and stays.
 */
export function trimVagueResultClause(bullet: string): string {
  const text = bullet.trim()
  const terminator = text.match(/[.;!?]+$/)?.[0] ?? ""
  const body = terminator ? text.slice(0, -terminator.length) : text
  const comma = body.lastIndexOf(",")
  if (comma === -1) return text

  const clause = body.slice(comma + 1).trim()
  const head = body.slice(0, comma).trim()
  if (!clause) return text
  // A real figure, or the marker standing in for one the candidate will fill: keep it.
  if (/\d/.test(clause) || /\[[^\]]*\]/.test(clause)) return text
  const words = clause.split(/\s+/)
  const first = words.find((w) => !CLAUSE_LEAD_INS.has(w.toLowerCase()))
  if (!first || !GERUND.test(first)) return text
  // Never trim a bullet down to a stub — a short head means the comma was structural, not a
  // tacked-on outcome.
  if (head.split(/\s+/).length < 3) return text
  return head + terminator
}

/** Apply the trim across every bullet the document carries. */
function trimVagueResultClauses(improved: ImprovedContent): ImprovedContent {
  return {
    ...improved,
    experience: improved.experience.map((exp) => ({
      ...exp,
      bullets: exp.bullets.map(trimVagueResultClause),
    })),
    projects: improved.projects?.map((p) => ({
      ...p,
      bullets: p.bullets?.map(trimVagueResultClause),
    })),
  }
}

/**
 * Check improved content against the source for fabricated facts.
 *
 * This guard used to run on the finished HTML, which meant parsing headings back out of a
 * model-authored document to find the summary, then paying a full HTML regeneration to fix
 * anything. Running it on the structured JSON removes the parsing entirely — the summary and
 * every bullet are addressable fields — and makes the corrective retry cheap.
 */
export function validateImprovedContent(
  improved: ImprovedContent,
  formData: FormData,
  sourceText: string | undefined,
  missingKeywords: string[] = [],
): { ok: boolean; warnings: string[] } {
  const warnings: string[] = []
  if (!sourceText) return { ok: true, warnings }
  const sourceLower = sourceText.toLowerCase()

  const checkClaims = (text: string, where: string) => {
    for (const claim of extractQuantifiedClaims(text)) {
      if (!claim.foundIn(sourceLower)) {
        warnings.push(`${where}: "${claim.raw}" is not supported by the source resume`)
      }
    }
  }

  checkClaims(improved.professionalSummary, "Professional summary")
  for (const exp of improved.experience) {
    for (const bullet of exp.bullets) {
      checkClaims(bullet, `Experience bullet (${exp.company || exp.role || "unnamed role"})`)
    }
    // The model may not rename an employer. Compare against the source AND the form data,
    // since a company the user typed in /form is legitimate even when the uploaded resume
    // text never mentioned it.
    const company = exp.company?.trim().toLowerCase()
    const inFormData = (formData.experience || []).some(
      (e) => e?.company?.trim().toLowerCase() === company,
    )
    if (company && !sourceLower.includes(company) && !inFormData) {
      warnings.push(`Company "${exp.company}" appears in neither the source resume nor the form data`)
    }
  }

  // Projects are only ever legitimate when evidenced in the source — there is no form-data
  // equivalent to cross-check against, so a project name absent from the source was invented.
  for (const project of improved.projects ?? []) {
    checkClaims(project.description ?? "", `Project (${project.name || "unnamed project"})`)
    const name = project.name?.trim().toLowerCase()
    if (name && !sourceLower.includes(name)) {
      warnings.push(`Project "${project.name}" does not appear in the source resume`)
    }
  }

  // Skills are a closed set: everything in the output must be evidenced in the source or
  // in the user's own form skill list.
  const formSkillsLower = (formData.skills || []).map((s) => s.trim().toLowerCase()).filter(Boolean)
  for (const skill of improved.skills) {
    if (!isSkillSupported(skill, sourceLower, formSkillsLower)) {
      warnings.push(`Skill "${skill}" is not evidenced in the source resume`)
    }
  }

  // ...and a covering one: every skill the candidate actually has must survive into the
  // output. Only checked when the model produced a skill list at all — an empty list is a
  // shape failure handled by normalization and by enforceSourceEvidence, not a targeted drop.
  if (improved.skills.length > 0) {
    const outputSkillsLower = improved.skills.join(" | ").toLowerCase()
    for (const formSkill of formData.skills || []) {
      if (!isSkillCovered(formSkill, outputSkillsLower)) {
        warnings.push(`Skill "${formSkill}" from the source was dropped from the output`)
      }
    }
  }

  // A language proficiency the source never states was guessed.
  for (const lang of improved.languages ?? []) {
    const level = lang.proficiency?.trim().toLowerCase()
    if (level && !sourceLower.includes(level)) {
      warnings.push(`Language proficiency "${lang.proficiency}" (${lang.language || "unnamed language"}) is not stated in the source resume`)
    }
  }

  // The missing-keywords list is shown to the model verbatim, which makes it the known
  // injection vector: a listed keyword that shows up in the output prose without source
  // evidence was planted to game the score, not surfaced from the resume.
  for (const kw of missingKeywords) {
    const k = kw.trim().toLowerCase()
    if (!k || sourceLower.includes(k)) continue
    const inSummary = improved.professionalSummary.toLowerCase().includes(k)
    const inBullets = improved.experience.some((exp) => exp.bullets.some((b) => b.toLowerCase().includes(k)))
    if (inSummary || inBullets) {
      warnings.push(`Job-description keyword "${kw}" appears in the output but has no evidence in the source resume`)
    }
  }

  return { ok: warnings.length === 0, warnings }
}

/**
 * Drop skill entries that say nothing the list does not already say — an exact repeat, or one
 * whose every token is already carried by a richer entry (".NET/C#" makes a separate "C#"
 * noise). Coverage is untouched by construction: only entries whose tokens all survive
 * elsewhere in the list are removed.
 */
function dedupeSkills(skills: string[]): string[] {
  const entries = skills
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((raw) => ({ raw, key: raw.toLowerCase(), tokens: skillTokens(raw.toLowerCase()) }))

  return entries
    .filter((e, i) => {
      if (entries.findIndex((o) => o.key === e.key) !== i) return false
      if (e.tokens.length === 0) return true
      return !entries.some(
        (o) => o.tokens.length > e.tokens.length && e.tokens.every((t) => o.tokens.includes(t)),
      )
    })
    .map((e) => e.raw)
}

/**
 * Deterministic last line for the fields that CAN be mechanically enforced. Prose still
 * carrying an unevidenced claim after the corrective retry can only be logged — editing a
 * sentence mechanically breaks its grammar — but skills are atomic and proficiency levels
 * detachable, so here the invariant is enforced rather than requested.
 */
export function enforceSourceEvidence(
  improved: ImprovedContent,
  formData: FormData,
  sourceText: string | undefined,
): ImprovedContent {
  if (!sourceText) return improved
  const sourceLower = sourceText.toLowerCase()
  const formSkillsLower = (formData.skills || []).map((s) => s.trim().toLowerCase()).filter(Boolean)
  const supported = improved.skills.filter((s) => isSkillSupported(s, sourceLower, formSkillsLower))
  // Both directions enforced: unsupported skills are removed, and any source skill the model
  // dropped is appended back verbatim. A fully-fabricated list therefore degrades to exactly
  // the user's own skills — never an empty section, never a lossy one.
  const supportedLower = supported.join(" | ").toLowerCase()
  const dropped = (formData.skills || []).filter((f) => f.trim() && !isSkillCovered(f, supportedLower))
  return {
    ...improved,
    skills: dedupeSkills([...supported, ...dropped]),
    languages: improved.languages?.map((lang) => {
      const level = lang.proficiency?.trim().toLowerCase()
      return level && !sourceLower.includes(level) ? { language: lang.language } : lang
    }),
  }
}

/**
 * Selects the top N criteria to focus on for this iteration,
 * batched by weight tier to avoid overwhelming the model.
 */
function selectTargetCriteria(
  weakCriteria: EvaluationSummary["weakCriteria"],
  iteration: number,
): EvaluationSummary["weakCriteria"] {
  if (weakCriteria.length <= 3) return weakCriteria

  const sorted = [...weakCriteria].sort((a, b) => {
    const weightA = CRITERIA_WEIGHTS[a.id] || 0
    const weightB = CRITERIA_WEIGHTS[b.id] || 0
    return weightB - weightA
  })

  // Tier 1 (iteration 0): Top 3 by weight — typically 47%+ of score
  // Tier 2 (iteration 1): Next 3
  // Tier 3 (iteration 2+): All remaining
  const batchSize = 3
  const startIdx = Math.min(iteration * batchSize, sorted.length)
  const endIdx = Math.min(startIdx + batchSize, sorted.length)

  const batch = sorted.slice(startIdx, endIdx)
  return batch.length > 0 ? batch : sorted.slice(0, batchSize)
}

function buildImprovementPrompt(input: ContentImproverInput): string {
  const ctx = input.evaluationContext
  const isRetry = input.iteration > 0
  const detectedLanguage = ctx.detectedLanguage || input.language || "en"
  const langName = getLanguageName(detectedLanguage)
  const marker = metricMarkerFor(detectedLanguage)

  // Select target criteria for this iteration (tiered batching)
  const targetCriteria = selectTargetCriteria(ctx.weakCriteria, input.iteration)

  const fixDirectives = targetCriteria.map((c, i) => {
    const weight = CRITERIA_WEIGHTS[c.id] || 0
    const potentialGain = Math.round((10 - (c.score || 0)) * weight / 10)
    const actionTemplate = CRITERION_FIX_TEMPLATES[c.id] ?? "Improve this criterion to score 9+/10."
    const subBullets = c.subDimensions.length > 0
      ? c.subDimensions.map((sd) => `  - ${sd.label} (${sd.score}/10): ${sd.feedback}`).join("\n")
      : `  - ${c.feedback}`
    return `${i + 1}. [${c.label} — ${c.score}/10, weight=${weight}%, potential gain=+${potentialGain}pts]
${subBullets}
   ACTION: ${actionTemplate}`
  }).join("\n\n")

  // Missing keywords are targeting information, never license to add: a keyword may only
  // enter the output when the source already evidences it. The rest stays out of the CV
  // and reaches the candidate as a flagged gap through the evaluation instead.
  const keywordsBlock = ctx.missingKeywords.length > 0
    ? `KEYWORDS THE JOB DESCRIPTION ASKS FOR THAT THE RESUME WAS SCORED AS MISSING:
${ctx.missingKeywords.slice(0, 8).map((kw) => `- "${kw}"`).join("\n")}
For each keyword, exactly one of two moves:
- The source resume EVIDENCES it (the skill/technology/practice appears there, possibly under different wording) → surface that evidence prominently, using the job description's term.
- The source does NOT evidence it → LEAVE IT OUT ENTIRELY. Not in the summary, not in skills, not in a bullet. An unevidenced keyword is the candidate's gap to close, never yours to paper over.`
    : ""

  // Build strengths preservation block
  const strengthsBlock = ctx.strongCriteria?.length > 0
    ? ctx.strongCriteria.slice(0, 3).map((c) => `- ${c.label} (${c.score}/10)`).join("\n")
    : ctx.topStrengths.slice(0, 3).join("\n")

  // Build red flags
  const redFlagsBlock = ctx.redFlags.length > 0
    ? `\nCRITICAL RED FLAGS (must resolve):\n${ctx.redFlags.map((f) => `- ${f}`).join("\n")}`
    : ""

  // Dynamic few-shot examples based on actual weak areas
  const needsQuantification = targetCriteria.some((c) => c.id === "quantification_metrics")
  const needsActionVerbs = targetCriteria.some((c) => c.id === "achievement_language")

  let examplesBlock = ""
  if (needsQuantification || needsActionVerbs) {
    examplesBlock = `
REWRITE PATTERNS (illustrative structure — the numbers MUST come from the source resume, never invented):
${needsActionVerbs ? `- "Responsible for managing the sales team" → "Directed [source-stated team size] sales team; [source-stated outcome]."
- "Worked on improving website performance" → "Optimized [source-stated system]; [source-stated measurable gain]."` : ""}
${needsQuantification ? `- "Improved customer satisfaction" → "[Source-stated metric] through [source-stated action]."
- "Managed multiple projects" → "Coordinated [source-stated count] projects [source-stated result]."` : ""}
IMPORTANT: The brackets above are placeholders. Only fill them with numbers/facts that literally appear in the source resume. If a metric is not in the source, write the literal marker ${marker} — never invent one to fill the slot.
`
  }

  return `You are an expert resume writer improving resume CONTENT. You output ONLY structured JSON — no HTML, no formatting, no markdown.

${isRetry ? `>>> RETRY ${input.iteration}/${input.maxIterations - 1} — previous attempt scored ${ctx.overallScore}/100. Target is 85+.` : `Current score: ${ctx.overallScore}/100. Target: 85+.`}

LANGUAGE: Write ALL content in ${langName} (${detectedLanguage}) — the language of the job description. If the source resume is written in a different language, TRANSLATE its content into ${langName}, conservatively:
- NEVER translate company names or other proper nouns — copy them verbatim.
- For job titles, certification names and degree names where you are not certain of the standard ${langName} equivalent, KEEP THE ORIGINAL TERM (optionally followed by a ${langName} translation in parentheses). Never invent a degree equivalence.
- Translation changes the wording only — every fact, number and date stays exactly as in the source.

=== EVALUATION FEEDBACK ===
Current overall: ${ctx.overallScore}/100. ATS: ${ctx.atsScore}/100.

${isRetry ? `Focusing on TIER ${input.iteration + 1} criteria (highest potential gain):\n` : ""}
PRIORITY FIXES (apply each deeply):
${fixDirectives}

${examplesBlock}

${keywordsBlock}

PRESERVE THESE STRENGTHS:
${strengthsBlock}
${redFlagsBlock}

=== SOURCE DATA ===
Original resume text:
"""
${ctx.sourceResumeText || ""}
"""

Candidate form data:
- Name: ${input.formData.fullName || ""}
- Professional Summary: ${input.formData.professionalSummary || ""}
- Experience: ${JSON.stringify(input.formData.experience || [])}
- Education: ${JSON.stringify(input.formData.education || [])}
- Skills: ${(input.formData.skills || []).join(", ")}

=== CRITICAL RULES ===
1. NEVER INVENT A NUMBER OR A FACT. Every percentage, currency amount, team size, user count, year count, company and achievement you write MUST appear literally in the source data above. Do NOT use "qualified ranges" or approximations as cover to invent figures.
2. WHEN A METRIC IS MISSING, WRITE THE MARKER ${marker} — exactly that literal text, in place of the number. It tells the candidate where to add their own figure. A bullet with an invented "40%" is a failure. Use the marker at most once per bullet, and only where a number genuinely belongs. Place it so the sentence stays complete and grammatical if the marker and the connector immediately before it are deleted — put the connector + marker at the END of the sentence: "Cut deployment time through parallel builds by ${marker}" is CORRECT; "Cut deployment time by ${marker} through parallel builds" is WRONG (deleting the marker strands "by" mid-sentence).
3. THE MARKER IS FOR PROSE ONLY (professionalSummary and bullets). In every other field — "dates", "degree", "school", "year", "issuer", "proficiency", any name — NEVER write ${marker} or any bracketed placeholder such as "[add dates]". If the source does not state a factual value, output an empty string "" for that field.
4. PROFESSIONAL SUMMARY MUST BE GROUNDED: build it ONLY from the candidate's actual role, skills, and qualifications as they appear in the source. Never invent metrics, achievements, team sizes, revenue, user counts, or years of experience the source does not state. Tightening phrasing is allowed; adding facts is not — and that covers technologies, methodologies, and practices too: never name a skill, tool, or discipline in the summary that the source does not contain.
5. Rewrite bullets using strong action verbs: Led, Drove, Built, Cut, Grew, Optimized, Launched, Delivered.
6. Every experience bullet should follow: [Action verb] + [What] + [Quantified result], where the quantified result is either taken from the source or written as ${marker}.
7. Keep the professional summary to 2-3 punchy sentences.
8. Maintain correct tense: past for previous roles, present for current.
9. SKILLS ARE A CLOSED SET, COVERED IN FULL: output EVERY skill from the source data — not a selection. Reorder so the ones relevant to the job description come first, and regrouping related ones is fine, but DROPPING one is not: not adding what the source lacks never licenses removing what the source has. NEVER add a skill or technology the source does not contain, NEVER swap one for a related one (JavaScript is not TypeScript — copy the source's exact term), and NEVER attach a proficiency level ("Advanced", "Intermediate") to a skill: output the bare skill name exactly as the source states it.
10. CERTIFICATIONS, LANGUAGES, PROJECTS: include an entry ONLY when it is explicitly evidenced in the source data above. If the source lists none, return an empty array — never invent a certification, language, or project to pad the resume. Copy names verbatim from the source; do not invent an issuing body or a year the source does not state.
11. A BULLET ENDS ON THE FACT. Never close one with a generic outcome clause the source does not state ("improving delivery predictability", "accelerating feature delivery", "supporting users"), and never with a dangling one-word suffix ("..., scaling."). A closing result clause is allowed ONLY when it carries a real figure from the source or the marker ${marker}. Otherwise the sentence simply stops — no flourish. Skills are also a set: never list one whose content is already inside another entry (".NET/C#" and a separate "C#" is a repeat, output only ".NET/C#").
12. NEVER INVENT A LANGUAGE PROFICIENCY. If the source states a level (e.g. "native", "fluent", "B2"), keep it; if it does not, omit the "proficiency" field entirely rather than guessing.

OUTPUT: Valid JSON only. No markdown, no code blocks, no explanation.
{
  "professionalSummary": "...",
  "experience": [
    {"role": "...", "company": "...", "dates": "...", "bullets": ["...", "..."]}
  ],
  "education": [
    {"degree": "...", "school": "...", "year": "..."}
  ],
  "skills": ["...", "..."],
  "certifications": [
    {"name": "...", "issuer": "...", "year": "..."}
  ],
  "languages": [
    {"language": "...", "proficiency": "..."}
  ],
  "projects": [
    {"name": "...", "description": "...", "bullets": ["...", "..."]}
  ]
}`
}

const SYSTEM_PROMPT = "You are an expert resume writer who improves resume content. Output ONLY valid JSON with improved resume sections. No HTML, no markdown, no code blocks. Do NOT include any reasoning, thinking, analysis, or preamble — your entire response MUST start with the character { and contain nothing before or after the JSON object. Preserve all factual information from the source, and never invent facts. Never introduce a skill, technology, tool, keyword, or proficiency level that the source content does not contain."

/** One improvement call: prompt in, parsed and shape-normalized content out. */
async function runImprovementCall(
  input: ContentImproverInput,
  prompt: string,
  temperature: number,
): Promise<ImprovedContent> {
  const result = await chatWithLogging(
    {
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
    },
    // Improved-content JSON for a resume is ~2-3k tokens; 12000 leaves headroom for GLM-5.2's
    // reasoning tokens, which are billed against max_tokens even though LLMBase returns only
    // the final content. Without that headroom a long reasoning pass truncates the JSON.
    {
      model: CONTENT_IMPROVEMENT_MODEL,
      maxTokens: 12000,
      temperature,
      reasoningEffort: IMPROVEMENT_REASONING_EFFORT,
      promptCacheKey: "pro-boost-content-improve-v1",
    },
  )

  // Always `message.content`, NEVER `reasoning_content` — see stripReasoningBlocks.
  const rawText = stripReasoningBlocks((result as any).choices[0]?.message?.content ?? "")
  if (!rawText) {
    throw new Error("Content improver returned empty response")
  }

  // Extract JSON from response
  let jsonToParse = rawText
  const jsonStart = jsonToParse.indexOf("{")
  const jsonEnd = jsonToParse.lastIndexOf("}")
  if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
    jsonToParse = jsonToParse.substring(jsonStart, jsonEnd + 1)
  }

  let rawParsed: unknown
  try {
    rawParsed = JSON.parse(jsonToParse)
  } catch (parseError) {
    logError("[content-improver]", "Failed to parse improved content JSON", {
      rawText: rawText.slice(0, 500),
      parseError,
    })
    throw new Error(`Content improvement parsing failed: ${parseError instanceof Error ? parseError.message : "unknown"}`)
  }

  // Structural coercion with safe defaults — a wrong-shaped field or a single malformed entry
  // degrades to empty rather than throwing away the whole (paid) improvement step.
  return normalizeImprovedContent(rawParsed, input.formData)
}

/**
 * Content-only improvement step. Takes evaluation feedback and returns improved structured
 * content (NOT HTML) — the only LLM call in the generation pipeline now that rendering is
 * deterministic.
 *
 * The fabrication guard runs here, on the JSON, and buys its corrective retry at the price of
 * one improvement call. It used to run on the finished HTML, where the same correction cost a
 * full document regeneration and could only be attempted after the expensive step had already
 * happened.
 */
export async function improveResumeContent(
  input: ContentImproverInput,
): Promise<ImprovedContent> {
  logInfo("[content-improver]", "Starting content improvement", {
    iteration: input.iteration,
    overallScore: input.evaluationContext.overallScore,
    weakCriteriaCount: input.evaluationContext.weakCriteria.length,
  })

  const prompt = buildImprovementPrompt(input)
  const sourceText = input.evaluationContext.sourceResumeText
  const missingKeywords = input.evaluationContext.missingKeywords ?? []
  const marker = metricMarkerFor(input.evaluationContext.detectedLanguage || input.language)

  let improved = await runImprovementCall(input, prompt, input.iteration === 0 ? 0.5 : 0.3)
  let check = validateImprovedContent(improved, input.formData, sourceText, missingKeywords)

  if (!check.ok) {
    logWarn("[content-improver]", "Unsupported claims in improved content — running corrective pass", {
      warningCount: check.warnings.length,
      warnings: check.warnings.slice(0, 5),
    })

    // Cap the list: a model that fabricated thirty numbers will not be talked down by a
    // thirty-line rebuttal, and the prompt cost grows for nothing.
    const corrective = `${prompt}

=== CORRECTIVE PASS — YOUR PREVIOUS OUTPUT WAS REJECTED ===
Each item below is a fact you wrote that does NOT appear in the source data — or a real
source skill you dropped.
${check.warnings.slice(0, 10).map((w) => `- ${w}`).join("\n")}

Rewrite the JSON. For each item above: a number → use the real figure from the source data or
the literal marker ${marker}; an added skill, technology, keyword, or proficiency level →
REMOVE it (or restore the exact term the source uses); a skill flagged as DROPPED → put it
back in the skills list exactly as the source states it. Keep everything else you wrote intact.`

    // Temperature 0.2: this is a correction, not a second creative attempt.
    improved = await runImprovementCall(input, corrective, 0.2)
    check = validateImprovedContent(improved, input.formData, sourceText, missingKeywords)
    if (!check.ok) {
      // Returning the corrected-but-still-imperfect output beats failing the request. The
      // second pass reliably removes most of the invented figures even when it misses one.
      logWarn("[content-improver]", "Claims still unsupported after corrective pass", {
        warningCount: check.warnings.length,
        warnings: check.warnings.slice(0, 5),
      })
    }
  }

  // Whatever the corrective retry left unsupported in the mechanically-enforceable fields
  // is removed here, not shipped.
  improved = enforceSourceEvidence(improved, input.formData, sourceText)
  // Prompted against, then cut deterministically: an unsupported outcome tacked onto a bullet
  // survives the corrective pass often enough that asking is not enough.
  improved = trimVagueResultClauses(improved)

  logInfo("[content-improver]", "Content improvement complete", {
    summaryLength: improved.professionalSummary.length,
    experienceCount: improved.experience.length,
    skillsCount: improved.skills.length,
    totalBullets: improved.experience.reduce((sum, e) => sum + e.bullets.length, 0),
    unsupportedClaims: check.warnings.length,
  })

  return improved
}
