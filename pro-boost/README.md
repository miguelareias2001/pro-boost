# Pro Boost

Credit-based SaaS that AI-evaluates and improves **resumes** (resume-only).
Users buy credits via Stripe, spend **1 credit per evaluate→generate cycle**.
No accounts — a JWT credit token rides in an HttpOnly `__Host-` cookie; Stripe
metadata is the source of truth.

> Solo-founder handover insurance: this mirrors `CLAUDE.md` for humans.

## Stack

| Layer | Tech |
|---|---|
| Framework | Next.js 15 App Router (TypeScript strict) |
| AI | `openai` SDK → LLMBase (`https://api.llmbase.ai/v1`), model `qwen/qwen3.6-35b-a3b` |
| Payments | Stripe (PaymentIntents + webhooks) |
| Auth/credits | JWT HS256 (`jose`) — no user accounts |
| KV | Railway Redis via `ioredis` (`REDIS_URL`) — **not** Vercel KV |
| PDF | `puppeteer-core` + `@sparticuz/chromium` |
| Text extract | `unpdf` (PDF), `mammoth` (DOCX), `tesseract.js` (OCR fallback) |
| Email | `nodemailer` → Zoho SMTP (transactional only) |
| UI | Radix UI + Tailwind CSS |
| Package manager | **pnpm** |

## User flow (3 steps)

1. **Buy credits** (`/pricing` → `/checkout`) → Stripe → JWT credit token cookie
2. **Evaluate** (`/evaluate`) → AI scores resume across **12 criteria** → consumes 1 credit
3. **Form** (`/form`) → review + photo + style → **Generate** (`/generate`) → improved resume HTML → PDF (no extra credit)

A free, no-LLM **Quick-Check** on the home page gives an instant score before the paywall.

## Dev commands

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm build
pnpm start
pnpm lint
pnpm test         # __tests__/*.test.ts via tsx
```

## Environment variables

Names only — fill values in Railway (or `.env.local` for dev). See `CLAUDE.md`
for the full list.

**Required:** `LLMBASE_API_KEY`, `STRIPE_SECRET_KEY`,
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `JWT_SECRET`,
`REDIS_URL`.

**Optional:** `TURNSTILE_SECRET_KEY` / `NEXT_PUBLIC_TURNSTILE_SITE_KEY`,
`CRON_SECRET`, `ADMIN_API_TOKEN`, `LLMBASE_MODEL_*` overrides,
`NEXT_PUBLIC_APP_URL`, `ENABLE_DEBUG_LOGGING`, `LOG_LEVEL`,
`ZOHO_SMTP_USER` / `ZOHO_SMTP_PASS`, `ERROR_WEBHOOK_URL`,
`NEXT_PUBLIC_UMAMI_WEBSITE_ID` / `NEXT_PUBLIC_UMAMI_SRC`.

## Deployment (Railway)

1. **Redis**: add a Railway Redis plugin → copy `REDIS_URL` into the Pro Boost service.
2. **Pro Boost service**: connect this repo, set all env vars, deploy.
3. **Stripe webhook**: in the Stripe dashboard add an endpoint for
   `payment_intent.succeeded` → `https://<your-domain>/api/webhooks/stripe`,
   copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. **Cron**: add a Railway Cron job hitting `GET /api/cron/cleanup-payment-intents`
   hourly with header `Authorization: Bearer <CRON_SECRET>`.
5. **Health/uptime**: register UptimeRobot against `GET /api/health`.
6. **Public assets** (see `public/ASSETS_NEEDED.md`): drop `favicon.ico`,
   `icon.png`, `apple-icon.png`, `og.png`.

## Critical gotchas

- **`enable_thinking: false` is mandatory** on every LLMBase call — without it
  the Qwen model emits raw reasoning text → JSON parse failure + token overflow.
- **pnpm only** — do not use npm/yarn.
- **Railway Redis, not Vercel KV.**
- **Stripe cents** — use `euroToCents()` (€1.49 = 149), never hardcode.
- **Never skip sanitize-html** on AI-generated HTML.
- **Model must never emit `<img>`** — the photo is injected server-side post-sanitize.

See `CLAUDE.md` for the complete spec and `docs/` for the dispute runbook +
analytics setup.
