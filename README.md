# Pro Boost — AI Resume Optimizer

Web app that evaluates a resume against a job description and produces a tailored version as a PDF. Users buy credit packs through Stripe; there are no user accounts.

**The hosted site is no longer online.** This repository holds the source code.

## How it works

1. **Buy credits** on `/pricing` and pay through Stripe at `/checkout`. The balance is carried in a signed token in an HttpOnly cookie (90 days) and can be recovered by email.
2. **Evaluate** at `/evaluate`: upload a PDF or DOCX (up to 10 MB, with OCR fallback for scanned PDFs) or paste the text, and paste the **job description, which is required**. The AI scores the resume and returns feedback. This step consumes 1 credit; a repeat of identical inputs within 24 hours is served from cache and consumes none.
3. **Review** at `/form`: correct the extracted data, pick one of 5 styles (modern, classic, minimal, corporate, vibrant), then fill in any missing figures the rewrite flags.
4. **Generate** at `/generate`: the resume is rendered, scored again and downloaded as a PDF. No extra credit. If the new score is lower, the app says so.

The home page also has a free Quick-Check that scores a pasted resume with fixed rules (no AI, job description optional, rate limited).

The output language follows the job description. Portuguese and English are the fully supported ones; Spanish, French, German and Italian are best-effort.

## Safeguards against invented content

The code is in [`pro-boost/lib/workflow/`](pro-boost/lib/workflow/).

- The rewriting prompt forbids inventing numbers or facts. Where a figure is missing it may insert a marker such as `[add metric]` for the user to fill in; unfilled markers are removed before rendering.
- The model's output is checked against the uploaded resume and the form data: figures with a unit (percentages, money, years, headcounts), company names, project names, skills, language proficiency levels and job-description keywords. A failed check triggers one corrective retry.
- After that retry, unsupported skills and proficiency levels are removed, dropped skills are restored, and vague closing result clauses are trimmed. Other unsupported claims in the text are only logged.
- When the resume is translated into another language, the word-matching checks (skills, proficiency, keywords) cannot apply; the figure, company and project checks remain.
- The model returns structured content only. The HTML is built by code, and education, dates, certifications, languages and projects reviewed in the form take precedence over the model's.

These checks are heuristics, not a guarantee. Users should read the result before using it.

## Evaluation criteria

| Criterion | Weight |
|-----------|--------|
| Keyword & Job Alignment | 20% |
| Skills-Based Evidence | 15% |
| Quantifiable Achievements | 14% |
| ATS Parsing Compatibility | 12% |
| Structure & Readability | 12% |
| Relevance to Target Role | 12% |
| Achievement-Oriented Language | 9% |
| Professional Brand & Value Proposition | 6% |

Each criterion is scored 0–10; the overall score (0–100) is the weighted sum. The model also returns a separate ATS score, which sets the readiness level: not-ready (<50), needs-work (50–69), good (70–84), excellent (85+).

## Credit packs

Prices in EUR as set in [`pro-boost/lib/pricing.ts`](pro-boost/lib/pricing.ts). No VAT is charged (small business exemption, as stated there).

| Pack | Credits | Price | Per credit | Savings |
|------|---------|-------|------------|---------|
| Trial | 1 | €1.49 | €1.49 | — |
| Starter | 5 | €3.99 | €0.80 | 46% |
| Standard | 15 | €7.99 | €0.53 | 64% |
| Professional | 50 | €14.99 | €0.30 | 80% |

## Tech stack

| Layer | Technology |
|-------|------------|
| App | Next.js 15 (App Router, API routes), React 18, TypeScript |
| UI | Tailwind CSS, Radix UI / shadcn/ui, recharts, next-themes (light/dark) |
| AI | `openai` SDK pointed at [LLMBase](https://llmbase.ai); default model `z-ai/glm-5.2` for both evaluation and rewriting |
| Payments | Stripe (PaymentIntents and webhooks, EUR) |
| Storage | Redis via `ioredis`, with an in-memory fallback |
| Files | `unpdf`, `mammoth`, `tesseract.js` for input; `puppeteer-core` and `@sparticuz/chromium` for PDF output |
| Email | `nodemailer` over Zoho SMTP |
| Security | `jose` (JWT), CSRF double-submit, rate limiting, `sanitize-html`, Cloudflare Turnstile |

## Quick start

Requires Node.js and pnpm (version pinned in `pro-boost/package.json`).

```bash
git clone https://github.com/miguelareias2001/pro-boost.git
cd pro-boost/pro-boost

pnpm install
cp .env.example .env.local   # then fill in the keys
pnpm dev                     # http://localhost:3000
```

You need an [LLMBase](https://llmbase.ai) API key and [Stripe](https://dashboard.stripe.com/apikeys) keys. The full list of variables, scripts and deployment steps is in [pro-boost/README.md](pro-boost/README.md). PDF export on macOS or Windows uses a locally installed Chrome (set `CHROME_PATH` if it is not in the default location).

## Project structure

```
pro-boost/
├── app/
│   ├── page.tsx        # Home: Quick-Check and credit packs
│   ├── pricing/  checkout/  evaluate/  form/  generate/
│   ├── pt/             # Portuguese pages
│   ├── api/            # API routes (below)
│   └── …               # Legal pages
├── components/         # UI components
├── lib/
│   ├── evaluate/       # Scoring engine
│   ├── workflow/       # Rewriting, safeguards, generation
│   ├── render/         # HTML rendering and styles
│   └── …               # AI client, credits, Stripe, Redis, email
├── __tests__/
├── docs/               # Compliance and analytics notes
└── middleware.ts       # Security headers (CSP) and locale
```

### API routes

All under `/api`: `evaluate-resume`, `improve-content`, `generate-document`, `generate-pdf`, `quick-check`, `create-payment-intent`, `credits/balance`, `credits/confirm`, `credits/recover`, `webhooks/stripe`, `csrf-token`, `cron/cleanup-payment-intents`, `health`, `admin/evaluation-quality`.

## Other documentation

The files in [`docs/`](docs/) (setup, API, deployment) were written for an earlier version and have not been updated: they still describe a different AI provider, storage and scoring. Where they differ from this README, follow the code.

## License

Private project. All rights reserved.
