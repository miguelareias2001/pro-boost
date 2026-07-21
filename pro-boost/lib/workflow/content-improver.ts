import { CONTENT_IMPROVEMENT_MODEL, IMPROVEMENT_REASONING_EFFORT, chatWithLogging, stripReasoningBlocks } from "@/lib/ai-client"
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
REWRITE PATTERNS (illustrative structure — the numbers MUST come from the source resume, never invented):
${needsActionVerbs ? `- "Responsible for managing the sales team" → "Directed [source-stated team size] sales team; [source-stated outcome]."
- "Worked on improving website performance" → "Optimized [source-stated system]; [source-stated measurable gain]."` : ""}
${needsQuantification ? `- "Improved customer satisfaction" → "[Source-stated metric] through [source-stated action]."
- "Managed multiple projects" → "Coordinated [source-stated count] projects [source-stated result]."` : ""}
IMPORTANT: The brackets above are placeholders. Only fill them with numbers/facts that literally appear in the source resume. If a metric is not in the source, omit it — do NOT invent one to fill the slot.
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
1. Use ONLY facts from the source data. NEVER fabricate exact numbers, companies, achievements, or experience claims. Do NOT use "qualified ranges" as cover to invent figures — if a metric is not in the source, omit it entirely.
2. PROFESSIONAL SUMMARY MUST BE GROUNDED: build it ONLY from the candidate's actual role, skills, and qualifications as they appear in the source resume. Never invent metrics, achievements, team sizes, revenue, user counts, or years of experience the source does not state. Tightening phrasing is allowed; adding new facts is not.
3. Rewrite bullets using strong action verbs: Led, Drove, Built, Cut, Grew, Optimized, Launched, Delivered.
4. Every experience bullet should follow: [Action verb] + [What] + [Quantified result] — but the quantified result MUST come from the source; omit the number if absent.
5. Keep the professional summary to 2-3 punchy sentences.
6. Maintain correct tense: past for previous roles, present for current.
7. Skills should be 6-8 items, prioritizing those mentioned in the job description.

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
