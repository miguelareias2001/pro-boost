import OpenAI from "openai"
import { logError, logInfo, logDebug } from "./logger"

const AI_TIMEOUT_MS = 300_000  // 5 minutes — enough for sequential eval calls
const DEFAULT_MAX_TOKENS = 4096
const DEFAULT_TEMPERATURE = 0.7

const client = new OpenAI({
  apiKey: process.env.LLMBASE_API_KEY,
  baseURL: "https://api.llmbase.ai/v1",
  timeout: AI_TIMEOUT_MS,
  maxRetries: 2,  // Retry on transient failures
})

export const GENERATION_MODEL = process.env.LLMBASE_MODEL_GENERATION ?? "deepseek/deepseek-v4-flash"
export const EVALUATION_MODEL = process.env.LLMBASE_MODEL_EVALUATION ?? "deepseek/deepseek-v4-flash"

export async function chatWithLogging(
  params: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming,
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
    const requestBody: Record<string, unknown> = {
      ...params,
      model,
      max_tokens: maxTokens,
      temperature,
    }

    if (options?.promptCacheKey) {
      requestBody.prompt_cache_key = options.promptCacheKey
    }

    if (options?.responseFormat) {
      requestBody.response_format = options.responseFormat
    }

    const result = await client.chat.completions.create(
      requestBody as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming
    )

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
