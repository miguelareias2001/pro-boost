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

export const GENERATION_MODEL = process.env.LLMBASE_MODEL_GENERATION ?? "qwen/qwen3.6-35b-a3b"
export const EVALUATION_MODEL = process.env.LLMBASE_MODEL_EVALUATION ?? "qwen/qwen3.6-35b-a3b"
export const CONTENT_IMPROVEMENT_MODEL = process.env.LLMBASE_MODEL_CONTENT_IMPROVEMENT ?? "qwen/qwen3.6-35b-a3b"

export async function chatWithLogging(
  params: Omit<OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming, "model">,
  options?: {
    model?: string
    maxTokens?: number
    temperature?: number
    promptCacheKey?: string
    responseFormat?: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming["response_format"]
  },
) {
  const model = options?.model ?? GENERATION_MODEL
  const maxTokens = options?.maxTokens ?? DEFAULT_MAX_TOKENS
  const temperature = options?.temperature ?? DEFAULT_TEMPERATURE

  logDebug("[ai]", "Calling LLMBase API", { model, maxTokens, promptCacheKey: options?.promptCacheKey, responseFormat: options?.responseFormat?.type })

  const startTime = Date.now()

  const requestBody: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming & {
    enable_thinking: boolean
    chat_template_kwargs: { enable_thinking: boolean }
    prompt_cache_key?: string
  } = {
    ...params,
    model,
    max_tokens: maxTokens,
    temperature,
    // Qwen3.x are hybrid reasoning models with thinking ENABLED by default. Left on, they
    // prepend a verbose "Thinking Process:" chain-of-thought to every response — breaking
    // JSON parsing, overflowing token budgets (truncation), and triggering retry storms.
    // Disable it: concise direct output, correct parsing, and far cheaper (no thinking tokens).
    // Both forms sent for portability: top-level (Qwen Cloud) + chat_template_kwargs (vLLM).
    enable_thinking: false,
    chat_template_kwargs: { enable_thinking: false },
  }

    if (options?.promptCacheKey) {
      requestBody.prompt_cache_key = options.promptCacheKey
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

      const durationMs = Date.now() - startTime
      logInfo("[ai]", "AI response received", {
        inputTokens: result.usage?.prompt_tokens ?? 0,
        outputTokens: result.usage?.completion_tokens ?? 0,
        durationMs,
      })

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

        const durationMs = Date.now() - startTime
        logInfo("[ai]", "AI response received (feature-stripped retry)", {
          inputTokens: result.usage?.prompt_tokens ?? 0,
          outputTokens: result.usage?.completion_tokens ?? 0,
          durationMs,
        })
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
  // Map the human-readable feature names back to the request-body keys we send.
  // MUST include enable_thinking + chat_template_kwargs: the app sends both on
  // every call, so a model that rejects either hits this path — without these
  // entries the rejection parses to [] and the feature-strip retry never fires.
  const NAME_TO_KEY: Record<string, string> = {
    enable_thinking: "enable_thinking",
    chat_template_kwargs: "chat_template_kwargs",
    temperature: "temperature",
    max_tokens: "max_tokens",
    max_completion_tokens: "max_completion_tokens",
    top_p: "top_p",
    presence_penalty: "presence_penalty",
    frequency_penalty: "frequency_penalty",
    response_format: "response_format",
    prompt_cache_key: "prompt_cache_key",
    logprobs: "logprobs",
    seed: "seed",
    stop: "stop",
    user: "user",
    n: "n",
  }
  return match[1]
    .split(/[,.]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .map((name) => NAME_TO_KEY[name])
    .filter(Boolean)
}
