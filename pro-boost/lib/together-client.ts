import Together from "together-ai"
import { logError, logWarn, logInfo, logDebug } from "./logger"

export const together = new Together({
  timeout: 300_000,  // 5 minutes per attempt (complex evaluation schemas need time)
  maxRetries: 1,     // max 2 attempts instead of default 3
})

export const GENERATION_MODEL = process.env.TOGETHER_MODEL_GENERATION ?? "google/gemma-4-31B-it"
export const EVALUATION_MODEL = process.env.TOGETHER_MODEL_EVALUATION ?? "google/gemma-4-31B-it"

/**
 * Qwen3.x puts structured output in `message.reasoning` unless reasoning is disabled.
 * Gemma 4 has thinking off by default and rejects the Qwen-style `reasoning` param,
 * so this constant is only spread when the caller targets a Qwen model.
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
