import OpenAI from "openai"
import { logError, logInfo, logDebug } from "./logger"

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

  try {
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

    const result = await getClient().chat.completions.create(requestBody)

    const durationMs = Date.now() - startTime
    logInfo("[ai]", "AI response received", {
      inputTokens: result.usage?.prompt_tokens ?? 0,
      outputTokens: result.usage?.completion_tokens ?? 0,
      durationMs,
    })

    return result
  } catch (error) {
    logError(
      "[ai]",
      "AI API error",
      error instanceof Error ? error : new Error(String(error)),
    )
    throw error
  }
}
