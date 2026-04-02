import Together from "together-ai"

export const together = new Together({
  timeout: 180_000,  // 3 minutes per attempt (large prompts need time)
  maxRetries: 1,     // max 2 attempts instead of default 3
})

export const GENERATION_MODEL = process.env.TOGETHER_MODEL_GENERATION ?? "Qwen/Qwen3.5-9B"
export const EVALUATION_MODEL = process.env.TOGETHER_MODEL_EVALUATION ?? "Qwen/Qwen3.5-9B"

/**
 * Qwen3.5 is a hybrid reasoning (thinking) model that puts output in
 * `message.reasoning` instead of `message.content` by default.
 * Disable reasoning for structured-output calls where we need clean JSON/HTML.
 */
export const REASONING_DISABLED = { reasoning: { enabled: false } } as const
