# Pro Boost Documentation Index

## Project Overview

**Pro Boost** is a credit-based AI Resume Optimizer built with Next.js 15. Users purchase credit packs, submit resumes for AI-powered evaluation, and generate optimized resume PDFs. The app is powered by Together AI (Qwen 3.5-9B) and uses Stripe for payment processing in EUR.

### Quick Stats

| Metric | Value |
|---|---|
| **App Name** | Pro Boost — AI Resume Optimizer |
| **Framework** | Next.js ^15.5.14 (App Router) |
| **Language** | TypeScript (strict mode) |
| **AI Provider** | Together AI (`together-ai` SDK) |
| **AI Model** | Qwen/Qwen3.5-9B |
| **Payment** | Stripe (EUR) |
| **UI** | Radix UI + Tailwind CSS + shadcn/ui |
| **Credit Packs** | 4 (Trial, Starter, Standard, Professional) |
| **Evaluation Criteria** | 10 scored dimensions |
| **Resume Styles** | 6 visual themes |
| **API Endpoints** | 9 (`/api/*`) |
| **Deployment** | Vercel |

---

## Documentation File Index

| # | File | Description |
|---|---|---|
| 0 | [00-INDEX.md](00-INDEX.md) | This file — quick reference and architecture overview |
| 1 | [01-DOCUMENT-SELECTION.md](01-DOCUMENT-SELECTION.md) | Credit pack selection, pricing table, and purchase flow |
| 2 | [02-FORM-DATA-COLLECTION.md](02-FORM-DATA-COLLECTION.md) | Resume evaluation — upload, scoring, and results display |
| 3 | [03-STYLE-SELECTION.md](03-STYLE-SELECTION.md) | Style system — 6 resume themes with design tokens |
| 4 | [04-AI-DOCUMENT-GENERATION.md](04-AI-DOCUMENT-GENERATION.md) | Together AI integration, generation pipeline, and PDF rendering |
| — | [GETTING-STARTED.md](GETTING-STARTED.md) | Setup guide — prerequisites, environment, scripts, and deployment |
| — | [README.md](README.md) | Directory index and quick links |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                      Pro Boost — AI Resume Optimizer                │
├─────────────────────────────────────────────────────────────────────┤
│                        3-Step User Workflow                         │
│                                                                     │
│  Step 1: Buy Credits          Step 2: Evaluate Resume               │
│  ┌──────────────────┐         ┌──────────────────────┐             │
│  │ Home Page (/)     │         │ /evaluate             │             │
│  │ 4 credit packs    │──→──→──→│ PDF upload or paste   │             │
│  │ Buy buttons       │         │ POST /api/evaluate    │             │
│  └──────────────────┘         │ Score + 10 criteria   │             │
│         │                     └──────────┬───────────┘             │
│         ▼                                │                          │
│  ┌──────────────────┐                    ▼                          │
│  │ /checkout         │         Step 3: Generate Resume              │
│  │ Stripe Elements   │         ┌──────────────────────┐             │
│  │ POST /api/create  │         │ /generate             │             │
│  │ payment-intent    │         │ POST /api/generate    │             │
│  └──────────────────┘         │ jsPDF → PDF download  │             │
│         │                     └──────────────────────┘             │
│         ▼                                                          │
│  POST /api/credits/confirm                                        │
│  JWT credit token (90-day, HttpOnly cookie)                       │
├─────────────────────────────────────────────────────────────────────┤
│                       External Services                             │
│    Together AI (Qwen 3.5-9B)     │     Stripe (EUR payments)       │
└─────────────────────────────────────────────────────────────────────┘
```

### API Endpoints

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/evaluate-resume` | Evaluate resume, consume 1 credit |
| `POST` | `/api/generate-document` | Generate styled resume (no credit consumption) |
| `POST` | `/api/create-payment-intent` | Create Stripe payment intent |
| `POST` | `/api/credits/confirm` | Confirm payment, mint JWT credit token |
| `GET` | `/api/credits/balance` | Read credit balance from JWT + Stripe |
| `POST` | `/api/credits/recover` | Recover credits from Stripe metadata |
| `POST` | `/api/webhooks/stripe` | Stripe webhook handler |
| `GET` | `/api/csrf-token` | CSRF token for form submissions |
| `GET` | `/api/cron/cleanup-payment-intents` | Cancel abandoned PaymentIntents (CRON_SECRET protected) |

### Credit Pack Pricing

| Pack | Credits | Price | Savings | Per-Credit |
|---|---|---|---|---|
| Trial | 1 | €2.00 | 0% | €2.00 |
| Starter | 3 | €5.99 | 0% | €2.00 |
| Standard | 10 | €17.99 | 10% | €1.80 |
| Professional | 25 | €39.99 | 20% | €1.60 |

### Key Source Files

| File | Role |
|---|---|
| `app/page.tsx` | Home — hero, credit packs, how-it-works |
| `app/evaluate/page.tsx` | Resume upload and evaluation results |
| `app/generate/page.tsx` | Resume generation and PDF download |
| `app/checkout/page.tsx` | Stripe checkout with name, email, CAPTCHA |
| `app/api/evaluate-resume/route.ts` | AI evaluation endpoint (10 criteria) |
| `app/api/generate-document/route.ts` | AI generation endpoint (6 styles) |
| `app/api/credits/confirm/route.ts` | 3-phase atomic credit claim |
| `lib/pricing.ts` | `CREDIT_PACKS` array and pricing logic |
| `lib/types.ts` | `DocumentType`, `StyleType`, `FormData` |

---

*Last Updated: April 2026*
