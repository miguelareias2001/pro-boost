# CLAUDE.md

Config for Claude Code (claude.ai/code) @ this repo.

## Project Overview

**Pro Boost — AI Resume Optimizer** — credit-based SaaS. Evaluates + improves resumes via LLMBase API (`deepseek/deepseek-v4-flash`). Users buy credits via Stripe, spend 1 credit/eval+gen cycle, get scored feedback + improved resume. Resumes only — no business cards, no email signatures.

**AI Provider:** **LLMBase.ai** (LLMBase GmbH, Germany — EU-only, GDPR-compliant). OpenAI-SDK-compatible @ `https://api.llmbase.ai/v1`. Model: `qwen/qwen3.5-35b-a3b` via LLMBase. Not direct Qwen. Not Gemini. Not Together AI.

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Next.js (App Router) | ^15.5.14 |
| Language | TypeScript (strict) | ^5.9.3 |
| React | React + React DOM | ^18.3.1 |
| AI | openai (LLMBase-compatible) | ^4.104.0 |
| Payments | stripe | ^22.0.0 |
| JWT | jose | ^6.2.2 |
| Validation | zod | ^3.25.76 |
| KV Store | @vercel/kv | ^3.0.0 |
| HTML Sanitization | sanitize-html | ^2.17.2 |
| PDF (client) | jspdf | latest |
| Charts | recharts | 2.15.0 |
| Toasts | sonner | ^1.7.4 |
| Forms | react-hook-form | ^7.71.1 |
| UI | Radix UI + Tailwind CSS | various |
| i18n | i18next | ^25.8.0 |

## Architecture Overview

### User Workflow (3 Steps)

1. **Buy Credits** — User selects pack, pays via Stripe Elements
2. **Evaluate Resume** — User uploads/pastes resume, AI scores across 10 criteria (0-10 each, overall 0-100 weighted)
3. **Generate Improved Resume** — AI generates improved version based on feedback

1 credit = 1 eval + 1 gen.

### Credit System

Credits tracked via **JWT tokens** in `__Host-credit-token` HttpOnly cookies (HS256, 90-day expiry). JWT = fast client cache; Stripe metadata = authoritative server backup.

**Token lifecycle:**
1. `mintCreditToken()` — creates JWT after successful Stripe payment
2. `verifyCreditToken()` — decodes/validates JWT claims with Zod schema
3. `useCredit()` — consumes 1 credit, returns fresh JWT with `creditsUsed++`
4. `getCreditBalance()` — reads balance, cross-checks Stripe metadata

**Race condition protection:** `consumed-tokens.ts` tracks used JWT IDs (JTIs) in Vercel KV to prevent double-spend on concurrent requests. KV down = falls back to per-process in-memory map.

**Recovery:** JWT cookie lost? `recoverCreditsByEmail()` reconstructs balance from Stripe PaymentIntent metadata.

### Credit Pack Pricing

| Pack | Credits | Price | Savings | Per-Credit |
|------|---------|-------|---------|------------|
| Trial | 1 | €2.00 | 0% | €2.00 |
| Starter | 3 | €5.99 | 0% | €2.00 |
| Standard | 10 | €17.99 | 10% | €1.80 |
| Professional | 25 | €39.99 | 20% | €1.60 |

All EUR. Stripe amounts in cents (`euroToCents()` in `lib/pricing.ts`).

### Key Directories

```
app/              — Next.js App Router (pages, layouts, API routes)
app/api/          — Server-side API endpoints (9 routes)
components/ui/    — Radix UI primitives (shadcn/ui style)
components/       — App-specific React components
lib/              — Core logic (types, pricing, credits, AI client, security)
```

## API Endpoints (9)

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/generate-document` | Generate improved resume from evaluation + form data |
| POST | `/api/create-payment-intent` | Create Stripe PaymentIntent for credit pack purchase |
| POST | `/api/evaluate-resume` | AI evaluation of resume text against 10 criteria |
| POST | `/api/credits/confirm` | Confirm credit consumption after evaluation/generation |
| POST | `/api/credits/recover` | Recover credit balance from Stripe metadata by email |
| GET | `/api/credits/balance` | Read current credit balance from JWT cookie |
| POST | `/api/webhooks/stripe` | Stripe webhook handler (payment success/failure) |
| GET | `/api/csrf-token` | Generate CSRF double-submit token |
| GET | `/api/cron/cleanup-payment-intents` | Cron job to clean stale payment intents (CRON_SECRET protected) |

## Key Lib Files

| File | Purpose |
|------|---------|
| `lib/ai-client.ts` | LLMBase API client singleton, `GENERATION_MODEL`, `EVALUATION_MODEL`, `chatWithLogging` |
| `lib/pricing.ts` | `CREDIT_PACKS` config, `euroToCents()`, `formatPrice()`, `getPackPriceInCents()` |
| `lib/credits.ts` | `mintCreditToken()`, `verifyCreditToken()`, `useCredit()`, `getCreditBalance()` — JWT credit lifecycle |
| `lib/credit-cookie.ts` | `__Host-credit-token` cookie: `setCreditCookie()`, `getCreditCookie()`, `clearCreditCookie()` |
| `lib/stripe-credits.ts` | `backupCreditUsage()`, `recoverCreditsByEmail()`, `getStripeCreditsUsed()` — Stripe metadata backup |
| `lib/types.ts` | All TypeScript type definitions (`DocumentType`, `FormData`, evaluation types, credit types) |
| `lib/csrf.ts` | `generateCsrfToken()`, `validateCsrfToken()` — double-submit cookie pattern |
| `lib/turnstile.ts` | `verifyTurnstile()` — Cloudflare CAPTCHA verification |
| `lib/rate-limit.ts` | `rateLimit()`, `getClientIp()` — Vercel KV-based rate limiting |
| `lib/sanitize-config.ts` | `SANITIZE_CONFIG` — allowed tags/attributes for AI HTML output |
| `lib/errors.ts` | `AppError` hierarchy, `handleApiError()` — structured error handling |
| `lib/consumed-tokens.ts` | `isConsumed()`, `markConsumed()` — JTI replay prevention |
| `lib/claim-lock.ts` | `acquireMintLock()`, `releaseMintLock()` — prevents concurrent token minting |
| `lib/kv.ts` | Vercel KV client with circuit breaker fallback |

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

Each 0-10. Overall 0-100 (weighted avg).

## Security Features

- **CSRF:** Double-submit cookie pattern (`lib/csrf.ts` + `middleware.ts`)
- **CAPTCHA:** Cloudflare Turnstile on checkout (optional, env-configured)
- **Rate Limiting:** Vercel KV-based, per-IP
- **HTML Sanitization:** `sanitize-html` with strict config on all AI output
- **JWT Credit Tokens:** HS256, 90-day expiry, HttpOnly, Secure, SameSite=Strict
- **Security Headers:** HSTS, X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin
- **Race Condition Protection:** JTI replay prevention via Vercel KV
- **Mint Lock:** `acquireMintLock()` prevents concurrent token creation for same payment

## Type System

```typescript
// Only "resume" — no other document types
type DocumentType = "resume"

// 6 style variants for generated resumes
type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"

// Credit JWT payload
interface CreditPayload {
  purchaseId: string   // Stripe PaymentIntent ID
  email: string
  packId: PackId       // "trial" | "starter" | "standard" | "professional"
  creditsTotal: number
  creditsUsed: number
}
```

## Environment Variables

### Required
- `LLMBASE_API_KEY` — LLMBase API key
- `STRIPE_SECRET_KEY` — Stripe server-side key
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — Stripe client-side key
- `STRIPE_WEBHOOK_SECRET` — Stripe webhook signing secret
- `JWT_SECRET` — HS256 signing key (32+ chars)

### Optional
- `TURNSTILE_SECRET_KEY` / `NEXT_PUBLIC_TURNSTILE_SITE_KEY` — CAPTCHA
- `CRON_SECRET` — Protects cron cleanup endpoint
- `LLMBASE_MODEL_GENERATION` / `LLMBASE_MODEL_EVALUATION` — Model overrides (default: `qwen/qwen3.5-35b-a3b`)
- `NEXT_PUBLIC_APP_URL` — Public URL for redirects
- `NODE_ENV` — development | production | test
- `ENABLE_DEBUG_LOGGING` — Verbose logs
- `LOG_LEVEL` — error | warn | info | debug

## Development Commands

```bash
npm install        # Install dependencies
npm run dev        # Start development server (http://localhost:3000)
npm run build      # Production build
npm start          # Run production server
npm run lint       # Run ESLint
npm test           # Run test suite (__tests__/*.test.ts via tsx)
```

**Note:** Build ignores TypeScript/ESLint errors (`ignoreBuildErrors: true` in `next.config.mjs`). Fix them anyway.

## Important Patterns + Conventions

### Error Handling
- Use `AppError` hierarchy from `lib/errors.ts` (`AuthError`, `ConfigurationError`, `PaymentError`, etc.)
- API routes use `handleApiError()` for consistent error responses
- Never catch/swallow errors silently — fail fast/loud

### KV Fallback
- Vercel KV operations go through `lib/kv.ts` with circuit breaker
- KV unavailable = system degrades gracefully (in-memory maps, Stripe cross-check)

### AI Model Calls
- LLMBase always returns content in `message.content` — no reasoning parameter needed
- Always sanitize AI HTML output through `sanitize-html` with `SANITIZE_CONFIG`

### Stripe Integration
- All amounts in EUR cents (€5.99 = 599)
- Use `euroToCents()` from `lib/pricing.ts` — never hardcode cent values
- Stripe metadata stores `credits_used` and `last_consumed_jti` as backup

### Credit Token Pattern
- After consuming credit, API returns fresh JWT in `Set-Cookie` header
- Frontend doesn't manage token state — cookies automatic
- Balance queries cross-check Stripe metadata for authoritativeness

### CSS + Styling
- Use `cn()` from `lib/utils.ts` (clsx + twMerge) for class merging
- Use CSS variables via `hsl(var(--name))` for theming, not hardcoded colors

## Key Gotchas

1. **LLMBase output:** Content always lands in `message.content` — no reasoning toggle needed. Default model `qwen/qwen3.5-35b-a3b` — fast inference, good quality. Override via `LLMBASE_MODEL_EVALUATION` / `LLMBASE_MODEL_GENERATION` env vars.
2. **Stripe amounts in cents:** €5.99 = 599 (use `euroToCents()`)
3. **JWT race conditions:** Two concurrent requests with same JWT → `useCredit()` detects JTI replay and returns winning request's replacement token
4. **KV cold starts:** Vercel KV may be empty after cold start; `getStripeTokenState()` cross-checks Stripe metadata as fallback
5. **One document type:** `DocumentType = "resume"` only — no business cards or email signatures
6. **Cookie prefix:** `__Host-` prefix requires `Secure`, `Path=/`, no `Domain` attribute — enforced by browser
7. **One-time generation:** Use `useRef` flag to prevent duplicate API calls in React StrictMode

## Build Configuration

- **TypeScript:** Strict mode, `ignoreBuildErrors: true` in `next.config.mjs`
- **ESLint:** `ignoreDuringBuilds: true` (fix errors regardless)
- **Images:** `unoptimized: true`
- **Security headers:** Configured in `next.config.mjs` headers array
