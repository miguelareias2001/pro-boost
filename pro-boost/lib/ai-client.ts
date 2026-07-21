import OpenAI from "openai"
import { logError, logInfo, logDebug, logWarn } from "./logger"

const AI_TIMEOUT_MS = 250_000  // Must be < client abort (310s) so server returns proper error first
const DEFAULT_MAX_TOKENS = 4096
const DEFAULT_TEMPERATURE = 0.7

// Lazy initialization: don't crash at module load time when API key is missing (e.g. in tests).
// The key check happens at call time via chatWithLogging.
let _client: OpenAI | null = null
function getClient(): OpenAI {
  if (!_client) {
    // Fail closed at call time (not module load — see lazy-init note above): a missing key
    // means a misconfigured deployment, not a silent request with a bogus "placeholder".
    const apiKey = process.env.LLMBASE_API_KEY
    if (!apiKey) {
      throw new Error("LLMBASE_API_KEY is not configured — refusing to create AI client.")
    }
    _client = new OpenAI({
      apiKey,
      baseURL: "https://api.llmbase.ai/v1",
      timeout: AI_TIMEOUT_MS,
      maxRetries: 2,
    })
  }
  return _client
}

export const GENERATION_MODEL = process.env.LLMBASE_MODEL_GENERATION ?? "z-ai/glm-5.2"
export const EVALUATION_MODEL = process.env.LLMBASE_MODEL_EVALUATION ?? "z-ai/glm-5.2"
export const CONTENT_IMPROVEMENT_MODEL = process.env.LLMBASE_MODEL_CONTENT_IMPROVEMENT ?? "z-ai/glm-5.2"

/**
 * Reasoning depth per call site. GLM-5.2 accepts ONLY low | medium | high — `"max"` 400s with
 * `does not support reasoning_effort "max"`, and that message does NOT match
 * parseUnsupportedFeatures below, so it fails hard rather than degrading. Never send it.
 *
 * The two sites differ deliberately, but the evidence is weak — do not treat this as settled.
 * Measured end-to-end through evaluateResumeText, n=1 per level:
 *
 *   effort   eval wall   output tokens   overallScore
 *   low        87s          3087             85
 *   medium     89s          3087             82
 *   high      109s          4118             84
 *
 * Read that carefully: reasoning_effort barely moves latency here, and the score column is
 * pure noise (sd reaches 7 at temperature 0; LLMBase throughput also swings ~2x run to run).
 * The ~88s floor is NOT the model — it is this file's eval prompt asking for a reasoning trace
 * plus 12 criteria with subDimensions, i.e. ~3k output tokens. Cutting eval latency means
 * cutting that prompt, not tuning this constant.
 *
 * So: evaluation runs `medium` (no measurable cost over `low`, avoids `high`'s +20s), and
 * content improvement — where writing quality actually lives, off the critical path — runs
 * `high`. Revisit with n>=5 before drawing any real conclusion.
 */
export const EVALUATION_REASONING_EFFORT = "medium" as const
export const IMPROVEMENT_REASONING_EFFORT = "high" as const

/**
 * Defence-in-depth for reasoning-model output.
 *
 * GLM-5.2 via LLMBase returns a clean `content` and no `reasoning_content` field at all
 * (verified against the live API), so nothing needs stripping today. But a proxy or model
 * change could start inlining a `<think>…</think>` block, and one such block turns every
 * JSON.parse in the pipeline into a hard failure. Callers run this on `message.content`
 * before parsing. NEVER parse `reasoning_content` — only ever `message.content`.
 */
export function stripReasoningBlocks(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
    // An unterminated opening tag means reasoning ran to the end — nothing usable follows.
    .replace(/<think(?:ing)?>[\s\S]*$/i, "")
    .trim()
}

export async function chatWithLogging(
  params: Omit<OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming, "model">,
  options?: {
    model?: string
    maxTokens?: number
    temperature?: number
    promptCacheKey?: string
    responseFormat?: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming["response_format"]
    /** GLM-5.2 reasoning depth. Only low|medium|high are accepted — see the constants above. */
    reasoningEffort?: "low" | "medium" | "high"
  },
) {
  const model = options?.model ?? GENERATION_MODEL
  const maxTokens = options?.maxTokens ?? DEFAULT_MAX_TOKENS
  const temperature = options?.temperature ?? DEFAULT_TEMPERATURE

  logDebug("[ai]", "Calling LLMBase API", { model, maxTokens, promptCacheKey: options?.promptCacheKey, responseFormat: options?.responseFormat?.type })

  const startTime = Date.now()

  const logReceived = (
    result: { usage?: { prompt_tokens?: number; completion_tokens?: number } },
    label: string,
  ) => {
    logInfo("[ai]", label, {
      inputTokens: result.usage?.prompt_tokens ?? 0,
      outputTokens: result.usage?.completion_tokens ?? 0,
      durationMs: Date.now() - startTime,
    })
  }

  const requestBody: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming & {
    prompt_cache_key?: string
  } = {
    ...params,
    model,
    max_tokens: maxTokens,
    temperature,
    // No `enable_thinking` / `chat_template_kwargs` / `thinking` flag. Those existed for Qwen3.x,
    // which inlined its chain-of-thought into `content` unless told not to. GLM-5.2 reasons on
    // its own and LLMBase hands back a clean `content` with no separate reasoning field, so an
    // explicit thinking flag buys nothing and only adds a param the proxy can reject. Reasoning
    // tokens still count against max_tokens, so downstream budgets carry headroom.
  }

    if (options?.promptCacheKey) {
      requestBody.prompt_cache_key = options.promptCacheKey
    }

    if (options?.reasoningEffort) {
      requestBody.reasoning_effort = options.reasoningEffort
    }

    if (options?.responseFormat) {
      requestBody.response_format = options.responseFormat
    }

    // Some LLMBase models (reasoning models like gpt-oss) reject features the app
    // always sends — temperature, max_tokens, response_format, prompt_cache_key.
    // That's a permanent 400 for that model, NOT a transient blip: without this
    // fallback the request fails hard and the user sees a misleading "try again"
    // message for an error retries can never fix. Detect the rejection, drop the
    // unsupported params, retry exactly once.
    try {
      const result = await getClient().chat.completions.create(requestBody)
      logReceived(result, "AI response received")
      return result
    } catch (error) {
      const unsupported = parseUnsupportedFeatures(error)
      if (unsupported.length === 0) {
        logError(
          "[ai]",
          "AI API error",
          error instanceof Error ? error : new Error(String(error)),
        )
        throw error
      }
      logWarn("[ai]", `Model rejected features — retrying without ${unsupported.join(", ")}`, { model })
      for (const feat of unsupported) {
        delete (requestBody as unknown as Record<string, unknown>)[feat]
      }
      try {
        const result = await getClient().chat.completions.create(requestBody)
        logReceived(result, "AI response received (feature-stripped retry)")
        return result
      } catch (retryError) {
        // Keep the [ai] debug trail intact: without this the retry failure escapes
        // untagged, leaving a "retrying…" warn with no matching error record.
        logError(
          "[ai]",
          "AI API error (feature-stripped retry)",
          retryError instanceof Error ? retryError : new Error(String(retryError)),
        )
        throw retryError
      }
    }
}

/**
 * Parse the provider's "Model X does not support the requested features: a, b, c"
 * 400 error into the list of param keys to strip. Returns [] for any other error
 * (so non-compatibility failures are re-thrown unchanged, never silently retried).
 */
function parseUnsupportedFeatures(error: unknown): string[] {
  if (!(error instanceof Error)) return []
  // `[\s\S]+` (not `.+`) so a multi-line feature list still parses; `$` stays
  // end-of-string so we capture the full tail after the colon.
  const match = error.message.match(/does not support the requested features?:\s*([\s\S]+)$/i)
  if (!match) return []
  // Whitelist of request-body keys safe to strip when the provider names them in a 400.
  // Every key maps to itself, so a Set is enough.
  //
  // Note this only catches the "does not support the requested features: …" shape matched
  // above. A bad `reasoning_effort` VALUE produces a different message ("does not support
  // reasoning_effort \"max\"") that this parser deliberately does not match — that is a
  // caller bug, not a model-capability mismatch, and should fail loudly rather than be
  // silently retried without reasoning.
  const STRIPPABLE = new Set([
    "reasoning_effort", "temperature", "max_tokens",
    "max_completion_tokens", "top_p", "presence_penalty", "frequency_penalty",
    "response_format", "prompt_cache_key", "logprobs", "seed", "stop", "user", "n",
  ])
  return match[1]
    .split(/[,.]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .filter((name) => STRIPPABLE.has(name))
}
