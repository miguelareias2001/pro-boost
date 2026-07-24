import { createHash } from "crypto"
import { EVALUATION_MODEL, EVALUATION_REASONING_EFFORT, chatWithLogging, stripReasoningBlocks } from "@/lib/ai-client"
import type {
  EnhancedEvaluateResumeResponse,
  EvaluationCriterion,
  EvaluationMetadata,
  EvaluateResumeRequest,
} from "@/lib/types"
import { EvaluationError } from "@/lib/errors"
import { logError, logWarn, logInfo, logDebug } from "@/lib/logger"
import { buildFewShotPrompt } from "@/lib/evaluate/fewshot-examples"
import { resolveOutputLanguage, getLanguageName, CRITERIA_WEIGHTS } from "@/lib/workflow/shared-templates"
import { persistentKv } from "@/lib/kv"

/**
 * Repair common JSON malformations from LLM output.
 * Only applies safe transformations — trailing commas and control chars.
 */
function repairLlmJson(raw: string): string {
  // Strip BOM if present (escape form avoids a literal U+FEFF that editors/git
  // can silently strip under unicode normalization, which would quietly disable this)
  let json = raw.replace(/^\uFEFF/, "")

  // Strip markdown code fences (```json ... ```)
  json = json.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "")

  // Strip control characters (0x00-0x1F except tab \t, newline \n, carriage return \r)
  // inside quoted strings only — preserves structural whitespace between tokens
  json = json.replace(/"(?:[^"\\]|\\.)*"/g, (match) => {
    return match.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
  })

  // Trailing comma removal — safest fix
  json = json.replace(/,\s*([}\]])/g, "$1")

  return json
}

// Bumped v12 -> v13 with the spelled-out extractedData contract: older cached responses were
// extracted without an address field and without education startDate/endDate, so replaying them
// would keep dropping the candidate's city and their education date range.
const CACHE_VERSION = "v13"

function evaluationCacheKey(input: EvaluationTextInput): string {
  // formatMetadata intentionally excluded — it changes across workflow iterations,
  // busting the cache for the same resume text. Format metadata is passed separately
  // to the AI prompt, not used as a cache discriminant.
  const payload = [CACHE_VERSION, input.resumeText, input.targetRole ?? "", input.jobDescription ?? "", input.seniority ?? ""].join("|")
  return `eval:${createHash("sha256").update(payload).digest("hex").slice(0, 32)}`
}

/** Weights for the 8 AI evaluation criteria — CRITERIA_WEIGHTS imported from shared-templates.ts (single source of truth). */

export function defaultCriteria(): EvaluationCriterion[] {
  return [
    { id: "keyword_alignment", label: "Keyword & Job Alignment", description: "Extract exact terminology from job description; keywords used in achievement context (not stuffed); hard skills, soft skills, and industry terminology all present; certifications named fully; modern/AI tooling terminology surfaced where the resume evidences it.", weight: CRITERIA_WEIGHTS["keyword_alignment"] },
    { id: "skills_evidence", label: "Skills-Based Evidence", description: "Every skill proven with quantifiable achievement; 60/40 hard/soft skills balance; proficiency level shown; AI literacy demonstrated; emotional intelligence evident; continuous learning visible.", weight: CRITERIA_WEIGHTS["skills_evidence"] },
    { id: "quantification_metrics", label: "Quantifiable Achievements", description: "Every achievement has a number; $ for revenue/budget/savings; % for growth/efficiency; time for speed/deadlines; volume for scale; includes context/baseline comparisons.", weight: CRITERIA_WEIGHTS["quantification_metrics"] },
    { id: "ats_parsing", label: "ATS Parsing Compatibility", description: "Single-column layout; standard section headings (Experience, Education, Skills); web-safe fonts (Arial, Calibri, Georgia); .docx or text PDF; no tables/graphics; contact info in body not headers/footers.", weight: CRITERIA_WEIGHTS["ats_parsing"] },
    { id: "format_readability", label: "Structure & Readability", description: "1 page (0-7 years) or 2 pages (8+ years); clear hierarchy; consistent spacing, date formats, punctuation and verb tense; zero spelling/grammar errors; concise — low-impact and repetitive content removed; most important info at top; adequate white space.", weight: CRITERIA_WEIGHTS["format_readability"] },
    { id: "achievement_language", label: "Achievement-Oriented Language", description: "Strong action verbs (Spearheaded, Orchestrated, Built); result-focused not duty-focused; past tense for previous roles; no 'responsible for' or passive voice; demonstrates initiative.", weight: CRITERIA_WEIGHTS["achievement_language"] },
    { id: "role_relevance", label: "Relevance to Target Role", description: "Summary tailored to target role; relevant experience prioritized; job requirements addressed explicitly; minimally relevant content removed; industry terminology used; degrees and certifications relevant to the role visible with dates.", weight: CRITERIA_WEIGHTS["role_relevance"] },
    { id: "professional_brand", label: "Professional Brand & Value Proposition", description: "Specific professional title/identity; clear value proposition; unique differentiation; consistent narrative; authentic voice (not AI-generic); industry perspective.", weight: CRITERIA_WEIGHTS["professional_brand"] },
  ]
}

export function normalizeWeights(criteria: EvaluationCriterion[]): EvaluationCriterion[] {
  const total = criteria.reduce((acc, criterion) => acc + (criterion.weight || 0), 0) || 1
  return criteria.map((criterion) => ({ ...criterion, weight: (criterion.weight / total) * 100 }))
}

const SYSTEM_PROMPT = "You are a precise resume evaluator. First provide a brief reasoning trace, then output ONLY raw JSON. No markdown formatting, no ```json code blocks. Your reasoning trace is plain text, followed by a single valid JSON object."

const REASONING_TEMPLATE = `BEFORE OUTPUTTING JSON, provide a brief reasoning trace:

REASONING TRACE:
1. Language detected: [EN/PT/FR/ES/DE/IT/other]
2. Resume type: [single-column | multi-column | executive | sparse]
3. Overall impression (2-3 words)
4. Top 3 strengths observed
5. Top 3 weaknesses observed
6. Calculated overall score (brief weighted calculation)

Then output ONLY the JSON object.
`

export type PromptVersion = "v1.0" | "v2.0"

export interface PromptMetadata {
  version: PromptVersion
  model: string
  timestamp: string
  description: string
}

export const PROMPT_VERSIONS: Record<PromptVersion, PromptMetadata> = {
  "v1.0": {
    version: "v1.0",
    model: "deepseek/deepseek-v4-flash",
    timestamp: "2026-05-01",
    description: "Initial single-shot prompt with JSON mode",
  },
  "v2.0": {
    version: "v2.0",
    model: "deepseek/deepseek-v4-flash",
    timestamp: "2026-05-26",
    description: "Few-shot prompting with calibration examples",
  },
}

const CURRENT_PROMPT_VERSION: PromptVersion = "v2.0"

export function getPromptMetadata(): PromptMetadata {
  const base = PROMPT_VERSIONS[CURRENT_PROMPT_VERSION]
  return {
    version: base.version,
    model: EVALUATION_MODEL,
    timestamp: base.timestamp,
    description: base.description,
  }
}

// Map PromptMetadata to EvaluationMetadata for response
function toEvaluationMetadata(meta: PromptMetadata): EvaluationMetadata {
  return {
    promptVersion: meta.version,
    model: meta.model,
    timestamp: meta.timestamp,
    promptDescription: meta.description,
  }
}

export interface EvaluationTextInput {
  resumeText: string
  jobDescription?: string
  targetRole?: string
  seniority?: EvaluateResumeRequest["seniority"]
  criteria?: EvaluationCriterion[]
  /** Format metadata extracted from generated HTML for accurate re-evaluation */
  formatMetadata?: string
  /** Skip the shared eval cache (read + write). For non-credit rescoring only. */
  skipCache?: boolean
}

export interface EvaluationTextResult {
  response: EnhancedEvaluateResumeResponse
  rawText: string
  jsonString: string
  fromCache?: boolean
}

async function evaluateResumeSingleCall(
  input: EvaluationTextInput,
  isRetry = false,
): Promise<{ rawText: string; parsed: EnhancedEvaluateResumeResponse }> {
  const criteria = input.criteria ?? defaultCriteria()
  const criteriaSpec = criteria.map((c) => `${c.label} [id="${c.id}", w=${c.weight.toFixed(1)}%]: ${c.description}`).join("\n  ")

  const inputs = [input.targetRole && `Role: ${input.targetRole}`, input.seniority, input.jobDescription && `JD: ${input.jobDescription.slice(0, 300)}...`].filter(Boolean).join(" | ")

  // Output language follows the JOB DESCRIPTION, not the resume (spec §4): the resume is
  // being tailored toward the vacancy. Falls back to the resume's language when no JD
  // (non-paid paths only — the paid flow always carries one).
  const outputLanguage = resolveOutputLanguage(input.jobDescription || input.resumeText)
  const outputLanguageName = getLanguageName(outputLanguage)

  const promptText = `You are evaluating a resume.

CRITICAL: Output ONLY a valid JSON object. No markdown, no code blocks, no explanations before or after. Start with { and end with }.

LANGUAGE RULE: Return ALL feedback in ${outputLanguageName} (${outputLanguage}) — the language of the job description — even when the resume itself is written in a different language.

All text fields (criteria[].feedback, summary, strengths, improvements, quickWins, atsTips, improvementRoadmap[].action, competitiveAdvantage, redFlags) must be in ${outputLanguageName}.

${buildFewShotPrompt(outputLanguage)}

Evaluate against these ${criteria.length} criteria:
${criteriaSpec}

${REASONING_TEMPLATE}

For each criterion, provide:
- id: exact criterion ID from above
- label: exact criterion label
- score: number 0-10
- feedback: detailed feedback (in the output language)
- subDimensions: array of 2-3 objects, each with id, label, score (0-10), feedback
- priority: "high" if score <6 or weight ≥10, "medium" if score <7, "low" otherwise

Also include:
- readinessLevel: "not-ready" if atsScore<50, "needs-work" if 50-69, "good" if 70-84, "excellent" if 85+
- atsScore: number 0-100
- keywordMatch: {matched: [strings], missing: [strings]}
${input.targetRole ? "- roleAlignment: number 0-100" : "- roleAlignment: OMIT (no target role provided)"}
- improvementRoadmap: [{phase: "immediate"|"short-term"|"long-term", action: string, impact: "high"|"medium"|"low", estimatedTime: string}]
- competitiveAdvantage: [3-5 strings]
- redFlags: [0-5 strings]
- strengths: [5-8 strings]
- improvements: [5-8 strings]
- quickWins: [5-8 strings]
- atsTips: [5-8 strings]
- summary: 2-3 sentences (in the output language)
- extractedData: every field below, copied VERBATIM from the resume in its original language. This is a transcription, not a rewrite: never translate, never reformat, never summarize, and never omit a value the resume states. A field the resume does not state is an empty string (or an empty array).
  {
    fullName, email, phone, address, linkedin, website, jobTitle, company, department, professionalSummary,
    experience: [{company, role, startDate, endDate, isCurrent, description}],
    education: [{school, degree, field, startDate, endDate, gpa}],
    skills: [],
    certifications: [{name, issuer, year}],
    languages: [{language, proficiency}],
    projects: [{name, description}]
  }
  - address: the location line as written ("Porto, Portugal") — city and country are wanted; a full street address is fine, it is reduced downstream.
  - startDate / endDate: the dates as the resume writes them ("Setembro 2023", "2019"). Education dates are stated as often as job dates and are the most frequently dropped field — do NOT leave them empty when the resume shows a year or a range. Set endDate to "" and isCurrent to true for a role still held.
  - for certifications, languages and projects include ONLY entries explicitly present in the resume; if none, return empty arrays. Never invent a language proficiency: omit it when the resume does not state one.

Resume to evaluate:
"""
${input.resumeText}
"""

${input.formatMetadata ? `${input.formatMetadata}\n\nUse the FORMAT METADATA above to accurately assess ats_parsing and format_readability criteria. This metadata describes the actual layout properties of the resume.\n\nIMPORTANT: If CONTACT metadata says "Present in styled header/banner", the contact info is in a visual header bar at the top of the resume — this is GOOD formatting, NOT a merging error. Do NOT report contact info as merged with other sections (e.g., skills) when it is in a header/banner. The plain text extraction may make them appear adjacent, but they are visually separated in the actual layout.` : ""}
${inputs ? `Context: ${inputs}` : ""}`

  logDebug("[evaluate-engine]", "Calling LLMBase (prompt-based JSON)", { model: EVALUATION_MODEL, isRetry })

  const retryPrefix = isRetry
    ? "\n\nIMPORTANT: Your previous response contained invalid JSON. You MUST output ONLY valid JSON this time. No trailing commas, all strings properly escaped, no unescaped newlines in string values. Double-check your JSON before outputting.\n\n"
    : ""

  const result = await chatWithLogging(
    {
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        // promptText already embeds the resume under "Resume to evaluate:" — don't
        // duplicate it here; that doubled the resume token cost on every eval call.
        { role: "user", content: `${retryPrefix}${promptText}` },
      ],
      temperature: 0,
    },
    // A truncated first attempt (finish_reason=length) is retriable, but the retry must use a
    // LARGER budget — the same cap would re-truncate identically, burning a second full LLM
    // call for a guaranteed failure. Budgets raised 6000/9000 -> 12000/16000 for GLM-5.2:
    // reasoning tokens are billed against max_tokens even though LLMBase returns only the
    // final content, so a cap that fits the JSON but not the reasoning truncates the JSON.
    {
      model: EVALUATION_MODEL,
      maxTokens: isRetry ? 16000 : 12000,
      reasoningEffort: EVALUATION_REASONING_EFFORT,
      promptCacheKey: isRetry ? undefined : "pro-boost-resume-eval-v2",
    },
  )

  const choice = (result as any).choices[0]
  // Always `message.content`, NEVER `reasoning_content` — see stripReasoningBlocks.
  const rawText = stripReasoningBlocks(choice?.message?.content ?? "")
  const finishReason = choice?.finish_reason

  if (!rawText) {
    throw new EvaluationError("AI returned empty response", true)
  }

  // Debug: log raw response length and tail for JSON debugging
  logDebug("[evaluate-engine]", "Raw AI response received", {
    length: rawText.length,
    finishReason,
    tail: rawText.slice(-200),
  })

  if (finishReason === "length") {
    logWarn("[evaluate-engine]", "AI output truncated (finish_reason=length)", {
      usage: result.usage,
      outputLength: rawText.length,
    })
    throw new EvaluationError("AI output was truncated — response too large for token limit", true)
  }

  let parsed: EnhancedEvaluateResumeResponse
  try {
    // Extract JSON from response (reasoning text may precede JSON)
    let jsonToParse = rawText.trim()
    // Find the first '{' that starts a JSON object — look for '{' followed by '"'
    // which indicates the start of a JSON key (strong signal vs braces in prose)
    let jsonStart = -1
    for (let i = 0; i < jsonToParse.length; i++) {
      if (jsonToParse[i] === "{") {
        const nextChar = jsonToParse.slice(i + 1).trimStart()[0]
        if (nextChar === '"') {
          jsonStart = i
          break
        }
      }
    }
    if (jsonStart === -1) {
      // Fallback: use first '{' if no '{"' pattern found
      jsonStart = jsonToParse.indexOf("{")
    }
    const jsonEnd = jsonToParse.lastIndexOf("}")
    if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
      jsonToParse = jsonToParse.substring(jsonStart, jsonEnd + 1)
      logDebug("[evaluate-engine]", "Extracted JSON from reasoning+JSON response", {
        reasoningLength: jsonStart,
        jsonLength: jsonEnd - jsonStart + 1
      })
    }
    let rawParsed: any
    try {
      rawParsed = JSON.parse(jsonToParse)
    } catch (initialError) {
      // Attempt JSON repair for common LLM malformations
      logWarn("[evaluate-engine]", "Initial JSON parse failed, attempting repair", {
        error: initialError instanceof Error ? initialError.message : "unknown",
        jsonLength: jsonToParse.length,
      })
      const repaired = repairLlmJson(jsonToParse)
      try {
        rawParsed = JSON.parse(repaired)
        logInfo("[evaluate-engine]", "JSON repair succeeded")
      } catch (repairError) {
        logError("[evaluate-engine]", "JSON repair also failed", {
          repairError: repairError instanceof Error ? repairError.message : "unknown",
          totalLength: jsonToParse.length,
          head: jsonToParse.slice(0, 400),
        })
        throw initialError
      }
    }

    // Fix GPA if number instead of string
    if (rawParsed.extractedData?.education) {
      for (const edu of rawParsed.extractedData.education) {
        if (edu.gpa !== null && edu.gpa !== undefined && typeof edu.gpa !== "string") {
          edu.gpa = String(edu.gpa)
        }
      }
    }

    // Basic validation - ensure required fields exist
    if (!Array.isArray(rawParsed.criteria) || rawParsed.criteria.length === 0) {
      logError("[evaluate-engine]", "AI response missing criteria array", { rawText: rawText.slice(0, 500) })
      throw new Error("Response missing criteria array")
    }

    parsed = rawParsed as EnhancedEvaluateResumeResponse
  } catch (parseError) {
    logError("[evaluate-engine]", "JSON parse or validation failed", { rawText: rawText.slice(0, 1000), parseError })
    throw new EvaluationError(
      `AI response parsing failed: ${parseError instanceof Error ? parseError.message : "unknown error"}`,
      true
    )
  }

  logInfo("[evaluate-engine]", "Single-call evaluation complete", { criteriaCount: parsed.criteria?.length ?? 0, finishReason })

  return { rawText, parsed }
}


export async function evaluateResumeText(input: EvaluationTextInput): Promise<EvaluationTextResult> {
  const criteria = input.criteria ?? defaultCriteria()
  const cacheKey = evaluationCacheKey(input)

  // skipCache callers (non-credit rescoring) bypass the shared cache — a cached
  // entry would let a later paid re-eval skip credit consumption.
  if (!input.skipCache) {
    const cached = await persistentKv.get(cacheKey)
    if (cached) {
      try {
        const cachedResponse = JSON.parse(cached) as EnhancedEvaluateResumeResponse
        logInfo("[evaluate-engine]", "Cache hit", { overallScore: cachedResponse.overallScore })
        return { response: cachedResponse, rawText: cached, jsonString: cached, fromCache: true }
      } catch {
        // Cache corrupt — continue
      }
    }
  }

  const startTime = Date.now()

  let result: { rawText: string; parsed: EnhancedEvaluateResumeResponse }
  try {
    result = await evaluateResumeSingleCall(input)
  } catch (firstError) {
    // Retry once on parse failure — LLMs sometimes produce malformed JSON on first try
    const retriable = firstError instanceof EvaluationError && firstError.retriable
    if (retriable) {
      logWarn("[evaluate-engine]", "First attempt JSON parse failed, retrying with stricter prompt")
      result = await evaluateResumeSingleCall(input, true)
    } else {
      throw firstError
    }
  }
  const duration = Date.now() - startTime
  logInfo("[evaluate-engine]", "Evaluation complete", { durationMs: duration })

  // Build full response
  const weightMap = new Map(criteria.map((c) => [c.id, c.weight]))
  const totalWeighted = result.parsed.criteria.reduce((acc, criterion) => {
    const weight = weightMap.get(criterion.id) ?? 0
    const clamped = Math.max(0, Math.min(10, Number(criterion.score)))
    return acc + (clamped / 10) * weight
  }, 0)

  const response: EnhancedEvaluateResumeResponse = {
    overallScore: Math.round(totalWeighted),
    detectedLanguage: resolveOutputLanguage(input.jobDescription || input.resumeText),
    criteria: result.parsed.criteria.map((c) => ({
      id: c.id,
      label: c.label,
      subDimensions: (c.subDimensions || []).map((sd) => ({
        id: sd.id,
        label: sd.label,
        score: Math.max(0, Math.min(10, Number(sd.score))),
        feedback: sd.feedback,
      })),
      score: Math.max(0, Math.min(10, Number(c.score))),
      feedback: c.feedback,
      priority: c.priority || "medium",
    })),
    readinessLevel: result.parsed.readinessLevel || "needs-work",
    atsScore: Math.max(0, Math.min(100, Number(result.parsed.atsScore ?? totalWeighted))),
    keywordMatch: {
      matched: (result.parsed.keywordMatch?.matched || []).slice(0, 10),
      missing: (result.parsed.keywordMatch?.missing || []).slice(0, 10),
    },
    roleAlignment: input.targetRole && result.parsed.roleAlignment != null ? Math.round(Math.max(0, Math.min(100, Number(result.parsed.roleAlignment)))) : undefined,
    improvementRoadmap: (result.parsed.improvementRoadmap || []).slice(0, 8),
    competitiveAdvantage: (result.parsed.competitiveAdvantage || []).slice(0, 5),
    redFlags: (result.parsed.redFlags || []).slice(0, 5),
    strengths: (result.parsed.strengths || []).slice(0, 8),
    improvements: (result.parsed.improvements || []).slice(0, 8),
    quickWins: (result.parsed.quickWins || []).slice(0, 8),
    atsTips: (result.parsed.atsTips || []).slice(0, 8),
    summary: result.parsed.summary || "",
    extractedData: result.parsed.extractedData || { experience: [], education: [], skills: [] },
    sourceResumeText: input.resumeText,
    raw: process.env.NODE_ENV !== "production" ? result.rawText : undefined,
    metadata: toEvaluationMetadata(getPromptMetadata()),
  }

  if (!input.skipCache) {
    const responseJson = JSON.stringify(response)
    try {
      await persistentKv.setnxex(cacheKey, responseJson, 86400)
    } catch {
      // Non-fatal
    }
  }

  return { response, rawText: result.rawText, jsonString: result.rawText }
}
