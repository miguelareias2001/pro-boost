import Together from "together-ai"
import { logError, logWarn, logInfo, logDebug } from "./logger"

export const together = new Together({
  timeout: 180_000,  // 3 minutes per attempt (large prompts need time)
  maxRetries: 1,     // max 2 attempts instead of default 3
})

export const GENERATION_MODEL = process.env.TOGETHER_MODEL_GENERATION ?? "Qwen/Qwen3.5-9B"
export const EVALUATION_MODEL = process.env.TOGETHER_MODEL_EVALUATION ?? "google/gemma-4-31B-it"

/**
 * Qwen3.5 is a hybrid reasoning (thinking) model that puts output in
 * `message.reasoning` instead of `message.content` by default.
 * Disable reasoning for structured-output calls where we need clean JSON/HTML.
 */
export const REASONING_DISABLED = { reasoning: { enabled: false } } as const

/**
 * Wrapper around Together AI chat completions with logging.
 * This is the main entry point for all AI API calls.
 */
export async function chatWithLogging(
  params: Together.CompletionCreateParams,
  options?: {
    model?: string
    maxTokens?: number
  },
) {
  const model = options?.model ?? GENERATION_MODEL
  const maxTokens = options?.maxTokens ?? 4096

  logDebug("[ai]", "Calling Together AI", { model, maxTokens })

  const startTime = Date.now()

  try {
    const result = await together.chat.completions.create({
      ...params,
      model,
      max_tokens: maxTokens,
    })

    const durationMs = Date.now() - startTime
    const inputTokens = result.usage?.prompt_tokens ?? 0
    const outputTokens = result.usage?.completion_tokens ?? 0

    logInfo("[ai]", "AI response received", { inputTokens, outputTokens, durationMs })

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
