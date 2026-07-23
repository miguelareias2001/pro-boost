# CLAUDE.md

Claude Code config for this repo.

## What

**Pro Boost** — credit-based SaaS. AI evaluates + improves resumes. Users buy credits via Stripe, spend 1 credit per eval+gen cycle. Resumes only — no other document types.

**AI:** LLMBase.ai (EU/GDPR, Germany). OpenAI-SDK-compatible @ `https://api.llmbase.ai/v1`. Model: `z-ai/glm-5.2`.
⚠️ **CRITICAL:**
- Send **no** `enable_thinking` / `chat_template_kwargs` / `thinking` flag. Those were a Qwen3.x workaround (Qwen inlined its chain-of-thought into `content`). GLM-5.2 reasons on its own and LLMBase returns a clean `content` with **no `reasoning_content` field at all** — verified against the live API.
- Reasoning depth is sent as `reasoning_effort`, and GLM-5.2 accepts **only `low` | `medium` | `high`**. `"max"` returns a 400 whose message does NOT match `parseUnsupportedFeatures`, so it fails hard instead of degrading. App sends `medium` (eval) / `high` (content improvement).
- Always parse `message.content`, never `reasoning_content`; run `stripReasoningBlocks()` on it first as insurance against a proxy that starts inlining `<think>`.
- Reasoning tokens are billed against `max_tokens` even though only the final content returns — eval runs 12k (16k retry), content-improve 12k.
- `nvidia/nemotron-3-ultra-550b-a55b` was **retired from LLMBase and 404s**. `GET /v1/models` is the source of truth — check it before assuming any model ID is live.

## Brand / Identity (canonical — use EVERYWHERE)

| What | Value |
|---|---|
| Production domain | `pro-boost.pt` (NOT `pro-boost.app`) |
| Contact/support email | `info@pro-boost.pt` (NOT `hello@proboost.pt` or any other prefix) |
| Transactional from-address | `ZOHO_SMTP_USER` env (verified sender), fallback `no-reply@pro-boost.pt` |
| Site URL source of truth | `SITE_URL` in `lib/site-url.ts` — env `NEXT_PUBLIC_APP_URL=https://pro-boost.pt` overrides fallback. Never hardcode the domain elsewhere. |
| No free trials | Zero-€ budget project. Every credit requires a succeeded Stripe PaymentIntent. The only free surface is `/api/quick-check` (deterministic, no LLM, lead magnet by design). Never add free-credit, promo, referral, or "first eval free" logic. |

## Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 15 App Router |
| Language | TypeScript strict |
| AI | openai SDK (LLMBase-compatible) |
| Payments | stripe |
| JWT | jose (HS256) |
| KV | **ioredis** (Railway Redis, `REDIS_URL`) — NOT Vercel KV |
| HTML sanitize | sanitize-html |
| PDF gen | puppeteer-core + @sparticuz/chromium |
| Text extract | unpdf (PDF), mammoth (DOCX), tesseract.js (OCR fallback) |
| Email | nodemailer (Zoho Mail SMTP, `ZOHO_SMTP_*`) |
| UI | Radix UI + Tailwind CSS |
| Package mgr | **pnpm** (not npm) |

## User Flow (3 steps)

1. **Buy Credits** → Stripe → JWT credit token in `__Host-credit-token` HttpOnly cookie
2. **Evaluate** (`/evaluate`) → AI scores resume across 8 criteria (job description **required** in the paid flow) → consumes 1 credit
3. **Form** (`/form`) → review extracted data → **Generate** (`/generate`) → improved resume HTML → download PDF (no extra credit)

## Credit System

JWT = fast cache. Stripe metadata = authoritative source of truth.

- `mintCreditToken()` — creates JWT after Stripe payment
- `verifyCreditToken()` — decode + Zod validate
- `useCredit()` — consume 1 credit → fresh JWT (`creditsUsed++`)
- `getCreditBalance()` — JWT decode + Stripe cross-check
- Race protection: JTI tracked in KV (`setnxex`) + Stripe `last_consumed_jti` CAS
- Mint lock: `acquireMintLock()` (Redis, 30s TTL) prevents duplicate JWT minting across instances
- Recovery: `recoverCreditsByEmail()` — scan Stripe PaymentIntents by email

## Pricing (`lib/pricing.ts`)

| Pack | Credits | Price | Savings |
|---|---|---|---|
| trial | 1 | €1.49 | — |
| starter | 5 | €3.99 | 46% |
| standard | 15 | €7.99 | 64% |
| professional | 50 | €14.99 | 80% |

All EUR. Stripe amounts in cents (`euroToCents()`). VAT exempt (Portuguese Art. 53 CIVA).

## Generation Pipeline

Single path, no score-based fork: content-improver (1 AI call, structured JSON) → deterministic renderer (`lib/render/render-resume.ts`, pure code, zero LLM) → async rescore for the before/after card. `/api/generate-document` 400s without an evaluation carrying `jobDescription` + `sourceResumeText`. Missing metrics are emitted as literal gap markers (e.g. `[add metric]`, localized) — the /form fill step lands in PR 2 (Delta F). Never skip sanitize-html on the rendered fragment (second layer after `escapeHtml`).

**Photo:** feature removed entirely (spec §4). No `<img>` anywhere — sanitize config strips it.

## Evaluation Criteria (8) — `lib/workflow/shared-templates.ts`

| Criterion | Weight |
|---|---|
| keyword_alignment | 20% |
| skills_evidence | 15% |
| quantification_metrics | 14% |
| ats_parsing | 12% |
| format_readability | 12% |
| role_relevance | 12% |
| achievement_language | 9% |
| professional_brand | 6% |

Consolidated from 12 (spec §5): `education_credentials` folded into `role_relevance`; `consistency_detail`/`brevity_impact` into `format_readability`; `ai_literacy` into `keyword_alignment`.

Eval cache: 24h, keyed by SHA256(resumeText+targetRole+jobDescription+seniority). Cache hit = no credit consumed.

## API Endpoints (13)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/evaluate-resume` | AI eval (8 criteria), requires job description, consumes 1 credit |
| POST | `/api/quick-check` | Free lead-magnet score (no credit, IP/email daily capped) |
| POST | `/api/generate-document` | Generate improved resume (no extra credit) |
| POST | `/api/generate-pdf` | Puppeteer PDF from HTML |
| POST | `/api/create-payment-intent` | Stripe PaymentIntent for pack purchase |
| POST | `/api/webhooks/stripe` | Stripe webhook → mint credit token |
| POST | `/api/credits/confirm` | Confirm payment, mint token (client-side confirm path) |
| POST | `/api/credits/recover` | Recover credits by email + PaymentIntent ID |
| GET | `/api/credits/balance` | Read credit balance |
| GET | `/api/csrf-token` | Generate CSRF double-submit token |
| GET | `/api/cron/cleanup-payment-intents` | Hourly cleanup (CRON_SECRET protected) |
| GET | `/api/health` | Liveness + Redis degradation probe (`force-dynamic`) |
| GET | `/api/admin/evaluation-quality` | Eval quality metrics vs golden dataset (ADMIN_API_TOKEN) |

## Key Lib Files

| File | Purpose |
|---|---|
| `lib/ai-client.ts` | LLMBase singleton, `GENERATION_MODEL`, `EVALUATION_MODEL`, `CONTENT_IMPROVEMENT_MODEL` |
| `lib/types.ts` | All TypeScript types |
| `lib/credits.ts` | JWT credit lifecycle |
| `lib/credit-cookie.ts` | `__Host-credit-token` cookie helpers |
| `lib/pricing.ts` | `CREDIT_PACKS`, `euroToCents()` |
| `lib/kv.ts` | ioredis client, circuit-breaker → in-memory fallback |
| `lib/consumed-tokens.ts` | JTI replay prevention (`setnxex`) |
| `lib/stripe-credits.ts` | `backupCreditUsage()`, `atomicStripeClaim()`, `recoverCreditsByEmail()` |
| `lib/errors.ts` | `AppError` hierarchy, `handleApiError()` |
| `lib/logger.ts` | `logError/logWarn/logInfo/logAudit` — JSON in prod |
| `lib/rate-limit.ts` | Sliding window via Railway Redis, `getClientIp()` |
| `lib/request-utils.ts` | `checkRateLimit()`, `requireStripe()`, `RATE_LIMITS`, `safeCompare()` constant-time |
| `lib/sanitize-config.ts` | `SANITIZE_CONFIG` — strips CSS `url()`, forbids `<img>` and `data:` URIs |
| `lib/csrf.ts` + `lib/csrf-middleware.ts` | Double-submit cookie, CSRF middleware |
| `lib/extract-text.ts` | PDF/DOCX text extraction, OCR fallback |
| `lib/evaluate/engine.ts` | `evaluateResumeText()`, KV cache, JSON repair, retry |
| `lib/workflow/shared-templates.ts` | `CRITERIA_WEIGHTS`, `CRITERIA_COUNT`, `detectLanguage()`, `detectFormatMetadata()` |
| `lib/workflow/resume-workflow.ts` | Single-pass improve → render → rescore (`runResumeImprovementWorkflow()`) |
| `lib/workflow/resume-generation.ts` | `generateResumeHtml()` — deterministic render entry, auto style pick |
| `lib/render/render-resume.ts` | Deterministic HTML renderer, `escapeHtml` on all content |
| `lib/workflow/content-improver.ts` | `improveResumeContent()` → structured JSON |
| `lib/admin-auth.ts` | `validateAdminAuth()` — constant-time bearer check |
| `lib/claim-lock.ts` | `acquireMintLock()`/`releaseMintLock()` — Redis TOCTOU guard (30s TTL) |
| `lib/email.ts` | `sendEmail()` — Zoho SMTP transactional email (no-op if unconfigured) |
| `lib/recovery-otp.ts` | `issueRecoveryOtp()`/`consumeRecoveryOtp()` — OTP gate for email-only credit recovery |
| `lib/site-url.ts` | `SITE_URL` — single source of truth for public URL |
| `lib/turnstile.ts` | `verifyTurnstile()` — CAPTCHA verification |
| `lib/breach.ts` | `logBreachIncident()` — GDPR Art. 33 breach record |
| `lib/legal-constants.ts` | Breach severity matrix, legal constants |
| `lib/stripe.ts` | Stripe SDK singleton |
| `lib/quick-check/score.ts` | `quickCheckScore()` — deterministic free-tier scoring |

## Security

- **CSRF:** Double-submit cookie (node runtime only — edge runtime unsupported)
- **CAPTCHA:** Cloudflare Turnstile on checkout (fail-closed in prod)
- **Rate limit:** per-IP + per-email + global, Railway Redis sliding window
- **HTML sanitize:** `escapeHtml` in the renderer is the primary boundary; strict `SANITIZE_CONFIG` as second layer, strips `url()` CSS, forbids `<img>`
- **JWT:** HS256, 90d expiry, HttpOnly, Secure, SameSite=Strict, `__Host-` prefix
- **JTI replay:** KV `setnxex` + Stripe CAS crosscheck
- **Admin:** `ADMIN_API_TOKEN` ≥32 chars, constant-time compare
- **CSP:** Set in `middleware.ts` Edge runtime

## Environment Variables

### Required
- `LLMBASE_API_KEY` — LLMBase API key
- `STRIPE_SECRET_KEY` — Stripe server key
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — Stripe client key
- `STRIPE_WEBHOOK_SECRET` — webhook signing secret
- `JWT_SECRET` — HS256 key (≥32 chars, warn if <64)
- `REDIS_URL` — Railway Redis connection string

### Optional
- `TURNSTILE_SECRET_KEY` / `NEXT_PUBLIC_TURNSTILE_SITE_KEY` — CAPTCHA
- `CRON_SECRET` — protects cron endpoint
- `ADMIN_API_TOKEN` — admin routes (≥32 chars)
- `LLMBASE_MODEL_GENERATION` / `LLMBASE_MODEL_EVALUATION` / `LLMBASE_MODEL_CONTENT_IMPROVEMENT` — model overrides
- `NEXT_PUBLIC_APP_URL` — public URL
- `ENABLE_DEBUG_LOGGING` — verbose timing logs
- `LOG_LEVEL` — error | warn | info | debug
- `ZOHO_SMTP_USER` / `ZOHO_SMTP_PASS` — transactional email (Zoho Mail SMTP)
- `ERROR_WEBHOOK_URL` — error alert webhook (Discord/BetterStack, rate-limited)
- `CHROME_PATH` — host Chrome binary for Puppeteer PDF (prod)
- `NEXT_PUBLIC_UMAMI_WEBSITE_ID` / `NEXT_PUBLIC_UMAMI_SRC` — privacy-first analytics

## Dev Commands

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm build
pnpm start
pnpm lint
pnpm test       # __tests__/*.test.ts via tsx
```

Build ignores TS/ESLint errors (`ignoreBuildErrors: true`). Fix them anyway.

## Comments

Pragmatic and rare. Don't restate what the code already says. Write a comment **only** when the *why* is non-obvious — a subtle invariant, a security trap, a non-intuitive design choice. Default to no comment. If the code reads clearly without it, delete it.

## Gotchas

1. **Model is `z-ai/glm-5.2`.** Send `reasoning_effort` (`medium` eval / `high` improve) — `"max"` 400s. Send NO `enable_thinking`/`thinking` flag (that was a Qwen3 workaround). Parse `message.content` only. Reasoning tokens count against `max_tokens` — keep headroom.
2. **pnpm only** — `pnpm` is the package manager, not `npm`.
3. **Railway Redis, not Vercel KV** — `REDIS_URL` env var. Circuit-breaker falls back to per-process in-memory Map (not cross-instance — accepted tradeoff).
4. **Stripe cents** — €1.49 = 149, use `euroToCents()`, never hardcode.
5. **5 style presets** — modern, classic, minimal, corporate, vibrant. No "creative".
6. **No photos, no images** — the photo feature was removed entirely; sanitize config forbids `<img>` and `data:` URIs.
7. **`__Host-` cookie** — requires `Secure`, `Path=/`, no `Domain` — browser-enforced.
8. **useRef guard** — `/generate` uses `useRef` to prevent duplicate API calls in StrictMode.
9. **Cache hit = no credit** — eval cache hit returns result without consuming credit.
10. **JWT_SECRET** — warn in logs if <64 chars. ADMIN_API_TOKEN must be ≥32 chars.
