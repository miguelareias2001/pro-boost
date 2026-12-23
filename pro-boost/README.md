# Pro Boost — developer notes

Resume evaluation and tailoring app. No user accounts: a JWT credit token rides in an HttpOnly cookie (`__Host-` prefixed over HTTPS), and Stripe metadata is the source of truth for credit usage.

The hosted site is no longer online. See the [root README](../README.md) for the product overview, the scoring criteria and the safeguards against invented content.

## Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 15 App Router (TypeScript strict) |
| AI | `openai` SDK → LLMBase (`https://api.llmbase.ai/v1`), default model `z-ai/glm-5.2` |
| Payments | Stripe (PaymentIntents + webhooks) |
| Auth/credits | JWT HS256 (`jose`) |
| KV | Redis via `ioredis` (`REDIS_URL`) |
| PDF output | `puppeteer-core` + `@sparticuz/chromium` |
| Text extraction | `unpdf` (PDF), `mammoth` (DOCX), `tesseract.js` (OCR fallback) |
| Email | `nodemailer` → Zoho SMTP (transactional and abandoned-checkout) |
| UI | Radix UI + Tailwind CSS |
| Package manager | pnpm |

## User flow

1. **Buy credits** (`/pricing` → `/checkout`) → Stripe → credit token cookie
2. **Evaluate** (`/evaluate`) → resume plus a required job description, scored on 8 criteria → consumes 1 credit
3. **Review** (`/form`) → correct the extracted data, choose a style, fill missing figures
4. **Generate** (`/generate`) → resume HTML → PDF (no extra credit)

The Quick-Check on the home page is rule-based (no LLM) and free.

## Commands

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm build
pnpm start
pnpm lint
pnpm test         # runs __tests__/*.test.ts with `npx tsx` (tsx is not a listed dependency)
```

## Environment variables

Copy `.env.example` to `.env.local` for development. `.env.example` does not list every variable the code reads; the lists below do.

**Required:** `LLMBASE_API_KEY`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `JWT_SECRET` (at least 32 characters).

**Also required in production:**

- `REDIS_URL`: without it, state is kept in memory, per process.
- `TURNSTILE_SECRET_KEY` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: outside development, checkout is rejected if the secret is missing.

**Optional:**

- Models: `LLMBASE_MODEL_EVALUATION`, `LLMBASE_MODEL_CONTENT_IMPROVEMENT`, `LLMBASE_MODEL_GENERATION` (no current call uses the last one; the HTML is rendered by code)
- Endpoints: `CRON_SECRET` (needed for the cron route), `ADMIN_API_TOKEN` (at least 32 characters, for the admin route)
- Email: `ZOHO_SMTP_USER`, `ZOHO_SMTP_PASS` (without them, email-code credit recovery does not work in production)
- General: `NEXT_PUBLIC_APP_URL`, `CHROME_PATH`, `ENABLE_DEBUG_LOGGING`, `LOG_LEVEL`, `ERROR_WEBHOOK_URL`, `NEXT_PUBLIC_UMAMI_WEBSITE_ID`, `NEXT_PUBLIC_UMAMI_SRC`

## Deployment (Railway)

1. **Redis**: add a Railway Redis service and give the app its `REDIS_URL`.
2. **App**: connect this repo with `pro-boost/` as the root directory, set the variables, deploy.
3. **Stripe webhook**: add an endpoint for `payment_intent.succeeded` at `https://<your-domain>/api/webhooks/stripe` and put the signing secret in `STRIPE_WEBHOOK_SECRET`.
4. **Cron**: call `GET /api/cron/cleanup-payment-intents` hourly with the header `Authorization: Bearer <CRON_SECRET>`. It handles abandoned-checkout emails and cancels stale PaymentIntents.
5. **Health check**: `GET /api/health`.

## Things to know

- **Reasoning effort**: the AI client sends `reasoning_effort` (`medium` for evaluation, `high` for rewriting). The default model accepts only `low`, `medium` or `high`.
- **pnpm only**: the lockfile is `pnpm-lock.yaml`.
- **Stripe amounts are in cents**: use `euroToCents()` (€1.49 = 149).
- **Keep `sanitize-html`** on any HTML that reaches the renderer or the PDF route.

Compliance and analytics notes are in [`docs/`](docs/).
