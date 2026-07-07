import { CONTENT_IMPROVEMENT_MODEL, chatWithLogging } from "@/lib/ai-client"
import type { EvaluationSummary } from "@/lib/evaluate/summary"
import type { FormData } from "@/lib/types"
import { logInfo, logError } from "@/lib/logger"
import { CRITERION_FIX_TEMPLATES, CRITERIA_WEIGHTS, getLanguageName } from "@/lib/workflow/shared-templates"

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
}

export interface ContentImproverInput {
  formData: FormData
  evaluationContext: EvaluationSummary
  iteration: number
  maxIterations: number
  language?: string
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

  // Build missing keywords block
  const keywordsBlock = ctx.missingKeywords.length > 0
    ? `MISSING KEYWORDS — weave these naturally into the content:
${ctx.missingKeywords.slice(0, 8).map((kw, i) => {
  const slot = i % 3 === 0 ? "Professional Summary" : i % 3 === 1 ? "Skills section" : "Experience bullet"
  return `- "${kw}" → ${slot}`
}).join("\n")}`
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
REWRITE PATTERNS (follow these transformation styles):
${needsActionVerbs ? `- "Responsible for managing the sales team" → "Directed 12-person sales team; implemented CRM tracking that increased close rate by 23%."
- "Worked on improving website performance" → "Optimized core web vitals; cut LCP from 4.2s to 1.1s, boosting organic traffic 40%."` : ""}
${needsQuantification ? `- "Improved customer satisfaction" → "Raised CSAT score from 72% to 91% through automated feedback routing."
- "Managed multiple projects" → "Coordinated 6 concurrent projects across 3 teams, delivering all within SLA."
- "Used AI tools for productivity" → "Leveraged ChatGPT to generate unit tests, achieving 85% coverage in 2 weeks."` : ""}
`
  }

  const detectedLanguage = ctx.detectedLanguage || input.language || "en"
  const langName = getLanguageName(detectedLanguage)

  return `You are an expert resume writer improving resume CONTENT. You output ONLY structured JSON — no HTML, no formatting, no markdown.

${isRetry ? `>>> RETRY ${input.iteration}/${input.maxIterations - 1} — previous attempt scored ${ctx.overallScore}/100. Target is 85+.` : `Current score: ${ctx.overallScore}/100. Target: 85+.`}

LANGUAGE: Write ALL content in ${langName} (${detectedLanguage}).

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
1. Use ONLY facts from the source data. Where specific metrics are absent, use qualified ranges clearly marked as estimates (e.g., "5+ years", "team of 3-5") — NEVER fabricate exact numbers, companies, or achievements.
2. Rewrite bullets using strong action verbs: Led, Drove, Built, Cut, Grew, Optimized, Launched, Delivered.
3. Every experience bullet should follow: [Action verb] + [What] + [Quantified result].
4. Keep the professional summary to 2-3 punchy sentences.
5. Maintain correct tense: past for previous roles, present for current.
6. Skills should be 6-8 items, prioritizing those mentioned in the job description.

OUTPUT: Valid JSON only. No markdown, no code blocks, no explanation.
{
  "professionalSummary": "...",
  "experience": [
    {"role": "...", "company": "...", "dates": "...", "bullets": ["...", "..."]}
  ],
  "education": [
    {"degree": "...", "school": "...", "year": "..."}
  ],
  "skills": ["...", "..."]
}`
}

/**
 * Content-only improvement step using a larger model.
 * Takes evaluation feedback and returns improved structured content (NOT HTML).
 * This is the first step in the two-step pipeline: improve content → format as HTML.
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
  const temperature = input.iteration === 0 ? 0.5 : 0.3

  const result = await chatWithLogging(
    {
      messages: [
        {
          role: "system",
          content: "You are an expert resume writer who improves resume content. Output ONLY valid JSON with improved resume sections. No HTML, no markdown, no code blocks. Do NOT include any reasoning, thinking, analysis, or preamble — your entire response MUST start with the character { and contain nothing before or after the JSON object. Preserve all factual information from the source.",
        },
        { role: "user", content: prompt },
      ],
    },
    // 4096 is enough now that the anti-reasoning system prompt stops the model wasting
    // tokens on a preamble. Improved-content JSON for a resume is ~2-3k tokens.
    { model: CONTENT_IMPROVEMENT_MODEL, maxTokens: 4096, temperature, promptCacheKey: "pro-boost-content-improve-v1" },
  )

  const rawText = ((result as any).choices[0]?.message?.content ?? "").trim()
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

  let improved: ImprovedContent
  try {
    improved = JSON.parse(jsonToParse) as ImprovedContent
  } catch (parseError) {
    logError("[content-improver]", "Failed to parse improved content JSON", {
      rawText: rawText.slice(0, 500),
      parseError,
    })
    throw new Error(`Content improvement parsing failed: ${parseError instanceof Error ? parseError.message : "unknown"}`)
  }

  // Normalize structure. The model can return wrong shapes at two levels:
  //  - top-level fields as non-arrays (an object instead of an array), where
  //    `value || []` keeps a truthy non-array in place and crashes the reduce/map below;
  //  - per-entry: an experience object missing `bullets` (or with it as a non-array),
  //    which crashes `e.bullets.length` in the log call below and discards the whole step.
  // Coerce both levels so a single malformed entry never takes down content improvement.
  improved = {
    professionalSummary: typeof improved.professionalSummary === "string"
      ? improved.professionalSummary
      : (input.formData.professionalSummary || ""),
    experience: Array.isArray(improved.experience)
      ? (improved.experience as any[]).map((e) => ({
          role: typeof e?.role === "string" ? e.role : "",
          company: typeof e?.company === "string" ? e.company : "",
          dates: typeof e?.dates === "string" ? e.dates : "",
          bullets: Array.isArray(e?.bullets) ? e.bullets.filter((b: any) => typeof b === "string") : [],
        }))
      : [],
    education: Array.isArray(improved.education)
      ? (improved.education as any[]).map((e) => ({
          degree: typeof e?.degree === "string" ? e.degree : "",
          school: typeof e?.school === "string" ? e.school : "",
          year: typeof e?.year === "string" ? e.year : "",
        }))
      : [],
    skills: Array.isArray(improved.skills)
      ? improved.skills.filter((s: any) => typeof s === "string")
      : (input.formData.skills || []),
  }

  logInfo("[content-improver]", "Content improvement complete", {
    summaryLength: improved.professionalSummary.length,
    experienceCount: improved.experience.length,
    skillsCount: improved.skills.length,
    totalBullets: improved.experience.reduce((sum, e) => sum + e.bullets.length, 0),
  })

  return improved
}
