# Pro Boost — AI Resume Optimizer (Copilot Instructions)

## Project Overview

**Pro Boost** is a credit-based SaaS application for resume evaluation and optimization. Users buy credit packs via Stripe, spend one credit per evaluation + generation cycle, and receive scored feedback plus an improved resume. **Only resumes** — no business cards, no email signatures.

**AI:** Together AI (`together-ai` SDK), model `Qwen/Qwen3.5-9B`. NOT Google Gemini.

## 3-Step Workflow

1. **Buy Credits** — Select pack on home page → `/checkout` → Stripe payment → JWT credit token
2. **Evaluate Resume** — Upload PDF or paste text at `/evaluate` → AI scores 10 criteria (each 0-10, overall 0-100)
3. **Generate Resume** — AI generates optimized version at `/generate` → PDF download

Each credit = 1 evaluation + 1 generation.

## Tech Stack

- Next.js 15 (App Router), TypeScript (strict)
- Together AI SDK (`together-ai` ^0.39.0) — Qwen/Qwen3.5-9B
- Stripe (EUR, PaymentIntents)
- @vercel/kv (rate limiting, token dedup)
- jose (JWT credit tokens, HS256)
- Zod (validation), sanitize-html (AI output)
- Radix UI + Tailwind CSS + shadcn/ui
- jsPDF (client-side PDF), recharts (charts)
- i18next (en/de), next-themes (dark/light)

## Key Files

### Pages
- `app/page.tsx` — Home: credit packs, hero, how-it-works
- `app/checkout/page.tsx` — Stripe checkout
- `app/evaluate/page.tsx` — Resume evaluation form + results
- `app/generate/page.tsx` — Resume generation + PDF download

### API Routes (9)
| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/create-payment-intent` | Stripe PaymentIntent for credit pack |
| POST | `/api/credits/confirm` | 3-phase credit claim, mint JWT |
| GET | `/api/credits/balance` | Read credit balance |
| POST | `/api/credits/recover` | Recover credits from Stripe metadata |
| POST | `/api/evaluate-resume` | AI evaluation (10 criteria) |
| POST | `/api/generate-document` | AI generation (6 styles) |
| POST | `/api/webhooks/stripe` | Stripe webhook handler |
| GET | `/api/csrf-token` | CSRF double-submit token |
| GET | `/api/cron/cleanup-payment-intents` | Cancel abandoned PaymentIntents |

### Core Library
- `lib/together-client.ts` — Together AI singleton, REASONING_DISABLED option
- `lib/pricing.ts` — CREDIT_PACKS, euroToCents()
- `lib/credits.ts` — JWT credit lifecycle (mint, verify, use, balance)
- `lib/credit-cookie.ts` — __Host-credit-token cookie helpers
- `lib/stripe-credits.ts` — Stripe metadata backup
- `lib/types.ts` — DocumentType ("resume" only), StyleType, FormData
- `lib/csrf.ts`, `lib/turnstile.ts`, `lib/rate-limit.ts` — Security
- `lib/errors.ts` — AppError hierarchy, handleApiError()

## Credit Packs

| Pack | Credits | Price | Per-Credit |
|------|---------|-------|------------|
| Trial | 1 | €2.00 | €2.00 |
| Starter | 3 | €5.99 | €2.00 |
| Standard | 10 | €17.99 | €1.80 |
| Professional | 25 | €39.99 | €1.60 |

## Evaluation Criteria (10)

format_readability (10%), structure_sections (10%), achievement_impact (12%), quantification_metrics (10%), skills_relevance (12%), tailoring (10%), ats_optimization (8%), clarity_conciseness (10%), consistency_grammar (9%), professional_brand (9%). Each 0-10, overall 0-100 weighted.

## AI Generation Pattern

```typescript
// CRITICAL: Qwen3.5 is hybrid reasoning — disable reasoning for structured output
import Together from "together-ai"

const together = new Together({ timeout: 180_000, maxRetries: 1 })
const response = await together.chat.completions.create({
  model: "Qwen/Qwen3.5-9B",
  messages: [...],
  max_tokens: 4096,
  reasoning: { enabled: false },  // ALWAYS for structured output
})
// Response in: response.choices[0].message.content
```

## Environment Variables

Required: `TOGETHER_API_KEY`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `JWT_SECRET`
Optional: `TURNSTILE_SECRET_KEY`, `CRON_SECRET`, `TOGETHER_MODEL_GENERATION`, `TOGETHER_MODEL_EVALUATION`, `NEXT_PUBLIC_APP_URL`

## Key Gotchas

1. **Qwen reasoning:** Always pass `{ reasoning: { enabled: false } }` for JSON/HTML output
2. **Stripe cents:** €5.99 = 599 (use `euroToCents()`)
3. **DocumentType = "resume"** only — no other types
4. **Not Gemini:** No `@ai-sdk/google`, no `GOOGLE_GENERATIVE_AI_API_KEY`
5. **Build ignores TS/ESLint errors** — fix them anyway
6. **Cookie prefix:** `__Host-` requires Secure, Path=/, no Domain

## Commands

```bash
npm install && npm run dev   # http://localhost:3000
npm run build                # Production build (30s+, never cancel)
npm run lint                 # ESLint
```
