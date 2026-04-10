# Pro Boost — AI Resume Optimizer

**ALWAYS follow these instructions first. Fallback to search or bash only when encountering unexpected information not covered here.**

## Project Overview

**Pro Boost** is a credit-based SaaS application for resume evaluation and optimization. Users purchase credit packs via Stripe, spend one credit per evaluation + generation cycle, and receive scored feedback plus an improved resume PDF. **Only resumes** — no business cards, no email signatures.

**AI Provider:** Together AI (`together-ai` npm SDK), model `Qwen/Qwen3.5-9B`. NOT Google Gemini. NOT OpenAI. NOT `@ai-sdk/google`.

**Working Directory:** `pro-boost/` is the Next.js app root. All commands and paths are relative to it.

## 3-Step Workflow

1. **Buy Credits** — User selects a credit pack on the home page, pays via Stripe Elements at `/checkout`
2. **Evaluate Resume** — User uploads PDF or pastes text at `/evaluate`, AI scores 10 criteria (each 0-10, overall 0-100 weighted)
3. **Generate Improved Resume** — AI generates an optimized resume at `/generate`, converted to PDF via jsPDF

**Each credit = 1 evaluation + 1 generation.** No separate evaluation fee. No per-document pricing.

## Tech Stack

- **Framework:** Next.js 15 (App Router), TypeScript (strict mode)
- **AI:** Together AI SDK (`together-ai` ^0.39.0), model Qwen/Qwen3.5-9B
- **Payments:** Stripe (EUR, PaymentIntents for credit packs)
- **JWT:** `jose` for credit token signing (HS256, 90-day expiry)
- **Validation:** Zod
- **KV Store:** @vercel/kv (rate limiting, token dedup, distributed locks)
- **PDF:** jsPDF (client-side)
- **Charts:** recharts
- **Forms:** react-hook-form
- **UI:** Radix UI + Tailwind CSS + shadcn/ui
- **i18n:** i18next (en/de)
- **Theme:** next-themes (dark/light)
- **Sanitization:** sanitize-html (strict config on all AI output)

## Key Files and Paths

### Pages
- `app/page.tsx` — Home: hero, credit packs, how-it-works
- `app/checkout/page.tsx` — Stripe checkout with name, email, CAPTCHA
- `app/evaluate/page.tsx` — Resume upload/paste, evaluation results, criteria scores
- `app/generate/page.tsx` — Resume generation, style selection, PDF download

### API Routes (9)
- `app/api/create-payment-intent/route.ts` — Create Stripe PaymentIntent for credit pack
- `app/api/credits/confirm/route.ts` — 3-phase atomic credit claim, mint JWT
- `app/api/credits/balance/route.ts` — Read credit balance from JWT + Stripe
- `app/api/credits/recover/route.ts` — Recover credits from Stripe metadata by email
- `app/api/evaluate-resume/route.ts` — AI evaluation (10 criteria), consume 1 credit
- `app/api/generate-document/route.ts` — AI generation (6 styles), no credit consumption
- `app/api/webhooks/stripe/route.ts` — Stripe webhook handler
- `app/api/csrf-token/route.ts` — GET: CSRF double-submit token
- `app/api/cron/cleanup-payment-intents/route.ts` — Cancel abandoned PaymentIntents

### Core Library
- `lib/together-client.ts` — Together AI client singleton, GENERATION_MODEL, EVALUATION_MODEL, REASONING_DISABLED
- `lib/pricing.ts` — CREDIT_PACKS, euroToCents(), formatPrice(), getPackPriceInCents()
- `lib/credits.ts` — mintCreditToken(), verifyCreditToken(), useCredit(), getCreditBalance()
- `lib/credit-cookie.ts` — __Host-credit-token cookie helpers
- `lib/stripe-credits.ts` — backupCreditUsage(), recoverCreditsByEmail()
- `lib/types.ts` — DocumentType, StyleType, FormData, evaluation types, credit types
- `lib/csrf.ts` — generateCsrfToken(), validateCsrfToken()
- `lib/turnstile.ts` — verifyTurnstile() (Cloudflare CAPTCHA)
- `lib/rate-limit.ts` — rateLimit(), getClientIp() (Vercel KV)
- `lib/sanitize-config.ts` — SANITIZE_CONFIG for AI HTML output
- `lib/errors.ts` — AppError hierarchy, handleApiError()
- `lib/consumed-tokens.ts` — isConsumed(), markConsumed() (JTI replay prevention)
- `lib/claim-lock.ts` — acquireMintLock(), releaseMintLock()
- `lib/kv.ts` — Vercel KV client with circuit breaker

## Credit System Mechanics

**Tracking:** JWT tokens in `__Host-credit-token` HttpOnly cookies (HS256, 90-day expiry). JWT is the fast client cache; Stripe metadata is the authoritative server backup.

**Token lifecycle:**
1. `mintCreditToken()` — creates JWT after successful Stripe payment
2. `verifyCreditToken()` — decodes and validates JWT claims with Zod schema
3. `useCredit()` — consumes one credit, returns fresh JWT with `creditsUsed++`
4. `getCreditBalance()` — reads balance, cross-checks Stripe metadata

**Race condition protection:** JTI tracking in Vercel KV (`consumed-tokens.ts`) prevents double-spending. Falls back to in-memory map if KV is down.

**Recovery:** `recoverCreditsByEmail()` reconstructs balance from Stripe PaymentIntent metadata.

## Credit Pack Pricing

| Pack | Credits | Price | Savings | Per-Credit |
|------|---------|-------|---------|------------|
| Trial | 1 | €2.00 | 0% | €2.00 |
| Starter | 3 | €5.99 | 0% | €2.00 |
| Standard | 10 | €17.99 | 10% | €1.80 |
| Professional | 25 | €39.99 | 20% | €1.60 |

All EUR. Stripe amounts in cents via `euroToCents()` in `lib/pricing.ts`. Never hardcode cent values.

## Evaluation Criteria (10)

| Criterion | Weight |
|-----------|--------|
| format_readability | 10% |
| structure_sections | 10% |
| achievement_impact | 12% |
| quantification_metrics | 10% |
| skills_relevance | 12% |
| tailoring | 10% |
| ats_optimization | 8% |
| clarity_conciseness | 10% |
| consistency_grammar | 9% |
| professional_brand | 9% |

Each criterion scored 0-10. Overall score 0-100 (weighted average). Weights sum to 100%.

## Security Features

- **CSRF:** Double-submit cookie pattern (`lib/csrf.ts` + `middleware.ts`)
- **CAPTCHA:** Cloudflare Turnstile on checkout (optional, env-configured)
- **Rate Limiting:** Vercel KV-based, per-IP (`lib/rate-limit.ts`)
- **HTML Sanitization:** sanitize-html with strict config on all AI output
- **JWT Credit Tokens:** HS256, 90-day expiry, HttpOnly, Secure, SameSite=Strict
- **Security Headers:** HSTS, X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin
- **Race Condition Protection:** JTI replay prevention via Vercel KV
- **Mint Lock:** `acquireMintLock()` prevents concurrent token creation for same payment

## Environment Variables

### Required
```
TOGETHER_API_KEY=                          # Together AI API key
STRIPE_SECRET_KEY=sk_test_...              # Stripe server-side key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...  # Stripe client-side key
STRIPE_WEBHOOK_SECRET=whsec_...            # Stripe webhook signing secret
JWT_SECRET=                                # HS256 signing key (32+ chars)
```

### Optional
```
TURNSTILE_SECRET_KEY=                      # Cloudflare CAPTCHA
NEXT_PUBLIC_TURNSTILE_SITE_KEY=            # Cloudflare CAPTCHA (client)
CRON_SECRET=                               # Cron endpoint protection
TOGETHER_MODEL_GENERATION=                 # Model override
TOGETHER_MODEL_EVALUATION=                 # Model override
NEXT_PUBLIC_APP_URL=http://localhost:3000   # Public URL
NODE_ENV=development                       # environment
ENABLE_DEBUG_LOGGING=                      # Verbose logs
LOG_LEVEL=error                            # error|warn|info|debug
```

## Development Commands

```bash
cd pro-boost/           # Always start here
npm install             # Install dependencies
npm run dev             # Dev server → http://localhost:3000
npm run build           # Production build (30s+, NEVER CANCEL)
npm run lint            # ESLint
npm start               # Production server
npm test                # Test suite (__tests__/*.test.ts via tsx)
```

**Note:** Build ignores TypeScript and ESLint errors (`ignoreBuildErrors: true` in `next.config.mjs`). Fix them anyway.

## Important Patterns and Conventions

### AI Generation (Together AI, NOT Vercel AI SDK)
```typescript
// lib/together-client.ts — client singleton
import Together from "together-ai"

// CRITICAL: Qwen3.5 is a hybrid reasoning model
// Without disabling reasoning, output goes to message.reasoning, NOT message.content
const REASONING_DISABLED = { reasoning: { enabled: false } }

// Evaluation call
const response = await together.chat.completions.create({
  model: "Qwen/Qwen3.5-9B",
  messages: [...],
  max_tokens: 8192,
  response_format: { type: "json_object" },
})

// Generation call
const response = await together.chat.completions.create({
  model: "Qwen/Qwen3.5-9B",
  messages: [...],
  max_tokens: 4096,
  ...REASONING_DISABLED,  // ALWAYS pass for structured output
})
```

### Type System
```typescript
type DocumentType = "resume"  // ONLY resume — no business-card, no email-signature
type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"
type PackId = "trial" | "starter" | "standard" | "professional"

interface CreditPayload {
  purchaseId: string   // Stripe PaymentIntent ID
  email: string
  packId: PackId
  creditsTotal: number
  creditsUsed: number
}
```

### Error Handling
- Use `AppError` hierarchy from `lib/errors.ts` (AuthError, ConfigurationError, PaymentError, etc.)
- API routes use `handleApiError()` for consistent error responses
- Never catch and swallow errors silently — fail fast and loud

### Credit Token Pattern
- After consuming a credit, API returns fresh JWT via `Set-Cookie` header
- Frontend does not manage token state — cookies are automatic
- Balance queries cross-check Stripe metadata for authoritativeness

### KV Fallback
- Vercel KV operations go through `lib/kv.ts` with circuit breaker
- If KV unavailable, system degrades gracefully (in-memory maps, Stripe cross-check)

### CSS and Styling
- Use `cn()` from `lib/utils.ts` (clsx + twMerge) for class merging
- Use CSS variables via `hsl(var(--name))` for theming, not hardcoded colors

## Common Pitfalls

1. **Qwen reasoning mode:** ALWAYS pass `REASONING_DISABLED` for structured output — otherwise response lands in `message.reasoning`, not `message.content`
2. **Stripe amounts in cents:** €5.99 = 599 (use `euroToCents()`)
3. **JWT race conditions:** Two concurrent requests with same JWT → `useCredit()` detects JTI replay, returns winner's replacement token
4. **KV cold starts:** Vercel KV may be empty after cold start; cross-check Stripe metadata as fallback
5. **One document type:** `DocumentType = "resume"` only — do not add business cards or email signatures
6. **Cookie prefix:** `__Host-` requires `Secure`, `Path=/`, no `Domain` attribute
7. **One-time generation:** Use `useRef` flag to prevent duplicate API calls in React StrictMode
8. **Not Gemini:** Never reference `@ai-sdk/google`, `GOOGLE_GENERATIVE_AI_API_KEY`, or Gemini models

## Context7 MCP

Before writing code that uses external libraries (Next.js, Stripe, Together AI, Radix UI, Tailwind, Zod, jsPDF, etc.), **MUST** use Context7 MCP to fetch current documentation. Never assume API behavior from training data.

## Performance

- `npm install`: 90s first run, 10s cached
- `npm run build`: 30s (NEVER CANCEL - timeout 120s+)
- `npm run lint`: 3s
- `npm run dev`: 2s startup
- AI evaluation: 30-60s (Together API)
- AI generation: 3-8s (Together API)
