# Domain 4: AI Document Generation

## Overview

The AI Document Generation engine produces styled resume HTML using Together AI's Qwen 3.5-9B model. The generation endpoint receives form data and a style choice, builds a style-aware prompt, calls the AI model, post-processes the output, and returns clean HTML. The client then converts this HTML to PDF using jsPDF.

## Files Involved

- **`app/api/generate-document/route.ts`**: Generation API route — AI call, prompt engineering, post-processing
- **`app/generate/page.tsx`**: Client-side generation orchestration — PDF rendering via jsPDF
- **`lib/types.ts`**: Type definitions

## Architecture

### Generation Pipeline

```
Generate page reads localStorage (formData, selectedStyles, evaluationSummary)
  → Verifies credit balance (creditsUsed > 0 — user must have evaluated first)
  → POST /api/generate-document for each style
     → Validate auth (credit cookie or Bearer header)
     → Verify creditsUsed > 0 (evaluation consumed a credit)
     → Build style-specific prompt with design tokens
     → Call Together AI (Qwen/Qwen3.5-9B)
     → Post-process: strip fences, sanitize HTML, wrap in full document
     → Return { content, type, style, variation }
  → Client renders HTML in sandboxed iframe
  → Client converts HTML to PDF via jsPDF
  → User downloads PDF
```

## API Endpoint: POST /api/generate-document

### Authentication

The endpoint requires a valid credit token:
- **Primary**: `__Host-credit-token` HttpOnly cookie (JWT)
- **Fallback**: `Authorization: Bearer <token>` header
- **Requirement**: `creditsUsed > 0` — the user must have completed an evaluation first

The generation endpoint does **not** consume an additional credit. The credit was consumed during the evaluation step.

### Request Format

```typescript
interface GenerateDocumentRequest {
  type: "resume"
  formData: Record<string, unknown>  // Populated by evaluation's extractedData
  style: StyleType                   // "modern" | "classic" | ... | "vibrant"
  evaluationContext?: string          // Summary from evaluation results
}
```

### Response Format

```typescript
interface GenerateDocumentResponse {
  content: string        // Full HTML document string
  type: "resume"
  style: StyleType       // Echo of requested style
  variation: 1           // Always 1
  error?: string
}
```

## AI Configuration

### Together AI SDK

The app uses the `together-ai` SDK (not Vercel AI SDK, not Google):

```typescript
import Together from "together-ai"

// lib/together-client.ts
const together = new Together({ timeout: 180_000, maxRetries: 1 })

// Then use: together.chat.completions.create({ model, messages, ... })
const response = await together.chat.completions.create({
  model: "Qwen/Qwen3.5-9B",
  temperature: 0.7,
  max_tokens: 4096,
  reasoning: { enabled: false },
  messages: [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt }
  ]
})
```

### Key Parameters

| Parameter | Value | Where | Rationale |
|---|---|---|---|
| `timeout` | `180_000` | Constructor | 3 minutes — accounts for slow AI responses |
| `maxRetries` | `1` | Constructor | One retry on transient failures |
| `model` | `Qwen/Qwen3.5-9B` | Per-call | Cost-effective, fast, good HTML generation |
| `temperature` | `0.7` | Per-call | Balances creativity with layout consistency |
| `max_tokens` | `4096` | Per-call | Sufficient for resume HTML (~2-3k tokens typical) |
| `reasoning.enabled` | `false` | Per-call | Disables Qwen's chain-of-thought for faster output |

### Prompt Engineering

The system prompt includes:

1. **Role definition**: Professional resume HTML designer
2. **Output constraints**: Inline CSS only, no scripts, no external assets
3. **Style tokens**: Font stack, header background, accent color, corner radius, title case
4. **Evaluation context** (optional): Strengths and weaknesses from the evaluation to guide improvements
5. **Section structure**: Header → Summary → Experience → Education → Skills

The user prompt includes:
- Resume data from `formData` (populated by evaluation's `extractedData`)
- The selected style name and its design tokens
- Optional `evaluationContext` for improvement guidance

## Post-Processing Pipeline

Raw AI output goes through three cleanup stages:

### 1. Strip Markdown Fences

```typescript
html = html.replace(/^```html\n?/i, "").replace(/\n?```$/i, "")
```

The AI may wrap HTML in triple-backtick code fences. This regex removes them.

### 2. Sanitize HTML

```typescript
import sanitizeHtml from "sanitize-html"

html = sanitizeHtml(html, {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "style"]),
  allowedAttributes: { ...sanitizeHtml.defaults.allowedAttributes, "*": ["style", "class"] }
})
```

Removes dangerous elements while preserving layout attributes.

### 3. Wrap in Full Document

The sanitized HTML is wrapped in a complete HTML document structure:

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Resume - {Style} Style</title>
</head>
<body>
  {generated HTML content}
</body>
</html>
```

## Client-Side PDF Generation

The generate page converts AI HTML to PDF using jsPDF:

1. **Render**: HTML is rendered in a sandboxed iframe using `srcdoc`
2. **Convert**: jsPDF processes the iframe content
3. **Theme**: Style-specific jsPDF theme adjusts fonts, colors, and layout
4. **Download**: User receives a downloadable PDF file

### Generation Loop

```typescript
for (const style of selectedStyles) {
  const response = await fetch("/api/generate-document", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "resume",
      formData,
      style,
      evaluationContext
    })
  })

  const { content } = await response.json()

  // Preview in sandboxed iframe
  iframeRef.current.srcdoc = content

  // Convert to PDF via jsPDF
  const pdf = await convertHtmlToPdf(content, style)
  // Download link provided
}
```

### Progress Tracking

The generate page tracks generation progress across all styles and displays status to the user.

## Error Handling

| Issue | Cause | Resolution |
|---|---|---|
| "AI service not configured" | Missing `TOGETHER_API_KEY` | Set environment variable |
| "No evaluation found" | `creditsUsed === 0` | User must evaluate first |
| Markdown fences in output | AI wrapping behavior | Stripped by regex post-processing |
| Malformed HTML | AI output quality | Sanitized by `sanitize-html` |
| Timeout after 180s | Slow AI response | One retry, then error to user |
| Invalid credit token | Expired or tampered JWT | Redirect to `/evaluate` |

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `TOGETHER_API_KEY` | Yes | Together AI API key |
| `TOGETHER_MODEL_GENERATION` | No | Override generation model (default: `Qwen/Qwen3.5-9B`) |
| `TOGETHER_MODEL_EVALUATION` | No | Override evaluation model (default: `Qwen/Qwen3.5-9B`) |

## Common Tasks

### Changing the AI Model

Set `TOGETHER_MODEL_GENERATION` environment variable to override the default:

```bash
TOGETHER_MODEL_GENERATION=Qwen/Qwen3.5-9B
```

Or edit the model string directly in `app/api/generate-document/route.ts`.

### Improving Output Quality

1. **Refine prompts**: Make style instructions more specific with concrete examples
2. **Adjust temperature**: Lower (0.3-0.5) for more consistent layouts, higher (0.8-0.9) for variety
3. **Increase max_tokens**: Allow longer outputs for content-heavy resumes
4. **Post-processing**: Add more sanitization rules for common AI mistakes

### Adding a New Output Format

The current pipeline only produces HTML → PDF. To add a format:

1. Modify the post-processing in the generation route
2. Add client-side conversion logic in `app/generate/page.tsx`
3. Update the `GenerateDocumentResponse` type

## Testing Checklist

- [ ] Generation requires valid credit token
- [ ] Generation fails if user has not evaluated (creditsUsed === 0)
- [ ] All 6 styles produce valid HTML output
- [ ] Markdown fences are stripped from output
- [ ] HTML is sanitized (no `<script>` tags, no dangerous elements)
- [ ] Output is wrapped in full HTML document
- [ ] jsPDF produces downloadable PDF files
- [ ] Sandboxed iframe preview matches PDF content
- [ ] Timeout handled gracefully (retry + user error message)
- [ ] Evaluation context improves generated output

---

*Last Updated: April 2026*
