# GEMINI.md

Configuration for Google Gemini AI assistant when working on this repository.

## Project Overview

**Pro Boost — AI Resume Optimizer** is a credit-based SaaS application that evaluates and improves resumes using LLMBase API (deepseek/deepseek-v4-flash). Users purchase credit packs via Stripe, spend one credit per evaluation + generation cycle, and receive scored feedback plus an improved resume. Only resumes — no business cards, no email signatures.

**AI Provider:** **LLMBase.ai** (LLMBase GmbH, Germany — EU-only servers, GDPR-compliant). OpenAI-SDK-compatible at `https://api.llmbase.ai/v1`. Model: `deepseek/deepseek-v4-flash` routed via LLMBase. Not direct DeepSeek. Not Google Gemini. Not Together AI.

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

1. **Buy Credits** — User selects a credit pack, pays via Stripe Elements
2. **Evaluate Resume** — User uploads/pastes resume text, AI scores it across 10 criteria (each 0-10, overall 0-100 weighted)
3. **Generate Improved Resume** — AI generates an improved version based on evaluation feedback

Each credit = 1 evaluation + 1 generation.

### Credit System

Credits are tracked via **JWT tokens** stored in `__Host-credit-token` HttpOnly cookies (HS256, 90-day expiry). The JWT is the fast client-side cache; Stripe metadata is the authoritative server-side backup.

**Token lifecycle:**
1. `mintCreditToken()` — creates JWT after successful Stripe payment
2. `verifyCreditToken()` — decodes and validates JWT claims with Zod schema
3. `useCredit()` — consumes one credit, returns fresh JWT with `creditsUsed++`
4. `getCreditBalance()` — reads balance, cross-checks Stripe metadata

**Race condition protection:** `consumed-tokens.ts` tracks used JWT IDs (JTIs) in Vercel KV to prevent double-spending on concurrent requests. If KV is down, falls back to per-process in-memory map.

**Recovery:** If the JWT cookie is lost, `recoverCreditsByEmail()` reconstructs balance from Stripe PaymentIntent metadata.

### Credit Pack Pricing

| Pack | Credits | Price | Savings | Per-Credit |
|------|---------|-------|---------|------------|
| Trial | 1 | €2.00 | 0% | €2.00 |
| Starter | 3 | €5.99 | 0% | €2.00 |
| Standard | 10 | €17.99 | 10% | €1.80 |
| Professional | 25 | €39.99 | 20% | €1.60 |

All prices in EUR. Stripe amounts in cents (`euroToCents()` in `lib/pricing.ts`).

### Key Directories

```
app/              — Next.js App Router (pages, layouts, API routes)
app/api/          — Server-side API endpoints (9 routes)
components/ui/    — Radix UI primitives (shadcn/ui style)
components/       — App-specific React components
lib/              — Core logic (types, pricing, credits, AI client, security)
docs/             — Domain-specific documentation (11 files)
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
| `lib/ai-client.ts` | LLMBase client singleton, `GENERATION_MODEL`, `EVALUATION_MODEL`, `chatWithLogging` |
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

Each criterion scored 0-10. Overall score 0-100 (weighted average).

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
- `LLMBASE_MODEL_GENERATION` / `LLMBASE_MODEL_EVALUATION` — Model overrides (default: `deepseek/deepseek-v4-flash`)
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

**Note:** Build ignores TypeScript and ESLint errors (`ignoreBuildErrors: true` in `next.config.mjs`). Fix them anyway.

## Important Patterns and Conventions

### Error Handling
- Use `AppError` hierarchy from `lib/errors.ts` (`AuthError`, `ConfigurationError`, `PaymentError`, etc.)
- API routes use `handleApiError()` for consistent error responses
- Never catch and swallow errors silently — fail fast and loud

### KV Fallback
- Vercel KV operations go through `lib/kv.ts` which has a circuit breaker
- If KV is unavailable, the system degrades gracefully (in-memory maps, Stripe cross-check)

### AI Model Calls
- LLMBase always returns content in `message.content` — no reasoning toggle needed
- Always sanitize AI HTML output through `sanitize-html` with `SANITIZE_CONFIG`

### Stripe Integration
- All amounts in EUR cents (€5.99 = 599)
- Use `euroToCents()` from `lib/pricing.ts` — never hardcode cent values
- Stripe metadata stores `credits_used` and `last_consumed_jti` as backup

### Credit Token Pattern
- After consuming a credit, the API returns a fresh JWT in a `Set-Cookie` header
- The frontend does not need to manage token state — cookies are automatic
- Balance queries cross-check Stripe metadata for authoritativeness

### CSS and Styling
- Use `cn()` from `lib/utils.ts` (clsx + twMerge) for class merging
- Use CSS variables via `hsl(var(--name))` for theming, not hardcoded colors

## Key Gotchas

1. **LLMBase output:** Content always lands in `message.content` — no reasoning toggle needed
2. **Stripe amounts in cents:** €5.99 = 599 (use `euroToCents()`)
3. **JWT race conditions:** Two concurrent requests with the same JWT → `useCredit()` detects JTI replay and returns the winning request's replacement token
4. **KV cold starts:** Vercel KV may be empty after cold start; `getStripeTokenState()` cross-checks Stripe metadata as fallback
5. **One document type:** `DocumentType = "resume"` only — do not add business cards or email signatures
6. **Cookie prefix:** `__Host-` prefix requires `Secure`, `Path=/`, no `Domain` attribute — these are enforced by the browser
7. **One-time generation:** Use `useRef` flag to prevent duplicate API calls in React StrictMode

## Build Configuration

- **TypeScript:** Strict mode, `ignoreBuildErrors: true` in `next.config.mjs`
- **ESLint:** `ignoreDuringBuilds: true` (fix errors regardless)
- **Images:** `unoptimized: true`
- **Security headers:** Configured in `next.config.mjs` headers array

## Documentation

Project documentation lives in `docs/`:
- `docs/README.md` — Navigation and learning paths
- `docs/GETTING-STARTED.md` — Onboarding guide
- `docs/00-INDEX.md` — Complete project overview
- `docs/01-DOCUMENT-SELECTION.md` through `docs/08-UI-UX-INFRASTRUCTURE.md` — Domain-specific docs

Refer to these for detailed implementation guidance on specific features.
