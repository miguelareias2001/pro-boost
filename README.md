# Pro Boost — AI Resume Optimizer

Credit-based resume evaluation and optimization service powered by Together AI. Upload your resume, get an AI-powered evaluation across 10 criteria, then generate an improved version ready for download.

![Next.js](https://img.shields.io/badge/Next.js-15.5.14-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-blue)
![React](https://img.shields.io/badge/React-18.3.1-61DAFB)
![AI](https://img.shields.io/badge/AI-Together%20AI%20%7C%20Qwen3.5-9B-purple)
![Payments](https://img.shields.io/badge/Payments-Stripe-635BFF)
![Deploy](https://img.shields.io/badge/Deploy-Vercel-000)

## Features

- **Credit-based system** — Buy credit packs, spend 1 credit per evaluation + generation cycle
- **AI resume evaluation** — 10 weighted criteria with radar chart visualization
- **AI resume generation** — Improved resume from evaluation context, 6 professional styles
- **PDF upload & download** — Upload PDF resumes for evaluation, download generated resumes as PDF
- **Stripe payments** — Secure checkout with credit pack pricing in EUR
- **Dark mode** — System-aware light/dark theme via `next-themes`
- **Security hardened** — CSRF protection, rate limiting, HTML sanitization, JWT credit tokens
- **Responsive** — Mobile-friendly UI with shadcn/ui components

## 3-Step Workflow

```
1. Buy Credits        2. Evaluate Resume       3. Generate Resume
   ┌─────────┐          ┌──────────────┐         ┌────────────────┐
   │ Homepage │──────►   │ /evaluate    │──────►  │ /generate      │
   │ /pricing │          │ Upload PDF   │         │ AI-improved    │
   │ /checkout│          │ or paste text│         │ PDF download   │
   └─────────┘          └──────────────┘         └────────────────┘
   Select pack           AI evaluates across      AI generates improved
   Stripe payment        10 weighted criteria     resume (no extra credit)
```

1. **Buy Credits** — Choose a credit pack on the homepage or `/pricing`, complete payment via Stripe at `/checkout`
2. **Evaluate Resume** — Upload a PDF or paste text at `/evaluate`; AI scores it across 10 criteria and returns detailed feedback (consumes 1 credit)
3. **Generate Resume** — AI generates an improved resume using the evaluation context at `/generate`; download as PDF (no additional credit consumed)

## Credit Pack Pricing

| Pack | Credits | Price (EUR) | Per-Credit | Savings |
|------|---------|-------------|------------|---------|
| Trial | 1 | €2.00 | €2.00 | — |
| Starter | 3 | €5.99 | €2.00 | — |
| Standard | 10 | €17.99 | €1.80 | 10% |
| Professional | 25 | €39.99 | €1.60 | 20% |

Each credit = 1 resume evaluation + 1 improved resume generation.

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js ^15.5.14, React ^18.3.1, TypeScript ^5.9.3, Tailwind CSS, shadcn/ui |
| **Backend** | Node.js, Next.js API Routes |
| **AI** | Together AI (together-ai ^0.39.0) with Qwen/Qwen3.5-9B |
| **Payments** | Stripe ^22.0.0 (EUR) |
| **Validation** | Zod ^3.25.76 |
| **Security** | jose ^6.2.2 (JWT), sanitize-html ^2.17.2, CSRF double-submit |
| **Rate Limiting** | @vercel/kv ^3.0.0 (Redis-backed) |
| **Charts** | recharts 2.15.0 |
| **PDF** | jspdf (client-side generation), unpdf ^1.4.0 (extraction), mammoth ^1.12.0 (DOCX) |
| **Theming** | next-themes |
| **Notifications** | sonner ^1.7.4 |
| **Deployment** | Vercel (primary) |

## Quick Start

```bash
# Clone the repository
git clone https://github.com/miguelareias2001/personal-branding-package.git
cd personal-branding-package/pro-boost

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local — see docs/SETUP.md for all required keys

# Start development server
npm run dev
```

Visit http://localhost:3000 to access the app.

### Required API Keys

- **Together AI:** https://api.together.ai — for resume evaluation and generation
- **Stripe:** https://dashboard.stripe.com/apikeys — for payment processing

See [docs/SETUP.md](docs/SETUP.md) for complete configuration instructions.

## Documentation

| Document | Description |
|----------|-------------|
| [docs/SETUP.md](docs/SETUP.md) | Local setup, environment variables, project structure |
| [docs/API.md](docs/API.md) | Complete API reference for all 9 endpoints |
| [docs/DEPLOYMENT-RAILWAY.md](docs/DEPLOYMENT-RAILWAY.md) | Vercel and Railway deployment guides |
| [pro-boost/docs/](pro-boost/docs/) | Feature-specific domain documentation |

## npm Scripts

```bash
npm run dev       # Start development server (localhost:3000)
npm run build     # Build for production
npm start         # Start production server
npm run lint      # Run ESLint
```

## Deployment

**Vercel** (recommended) — native support for KV, cron jobs, and edge functions:

```bash
# Push to GitHub, then import in Vercel dashboard
# See docs/DEPLOYMENT-RAILWAY.md for step-by-step
```

**Railway** (alternative) — note that @vercel/kv features degrade to in-memory fallback.

See [docs/DEPLOYMENT-RAILWAY.md](docs/DEPLOYMENT-RAILWAY.md) for detailed deployment instructions for both platforms.

## Project Structure

```
pro-boost/
├── app/
│   ├── page.tsx                    # Home — credit packs + CTA
│   ├── layout.tsx                  # Root layout (ThemeProvider, ErrorBoundary)
│   ├── evaluate/page.tsx           # Resume upload + evaluation results
│   ├── generate/page.tsx           # AI resume generation + PDF download
│   ├── checkout/page.tsx           # Stripe payment + Turnstile CAPTCHA
│   ├── pricing/page.tsx            # Standalone pricing page
│   ├── api/
│   │   ├── generate-document/      # AI resume generation endpoint
│   │   ├── evaluate-resume/        # Resume evaluation endpoint
│   │   ├── create-payment-intent/  # Stripe PaymentIntent creation
│   │   ├── credits/                # Credit balance, confirm, recover
│   │   ├── webhooks/stripe/        # Stripe webhook handler
│   │   ├── csrf-token/             # CSRF token issuance
│   │   └── cron/                   # Scheduled cleanup jobs
│   └── privacy-policy/ terms/ cookies/ imprint/  # Legal pages
├── components/                     # React components (credit-balance, radar chart, etc.)
├── lib/                            # Core logic (Together AI client, credits, pricing, etc.)
├── middleware.ts                   # CSRF middleware
├── next.config.mjs                 # Security headers
└── vercel.json                     # Cron job configuration
```

## Evaluation Criteria (10 Dimensions)

| Criterion | Weight |
|-----------|--------|
| Formatting & Readability | 10% |
| Structure & Sections | 10% |
| Achievement Orientation | 12% |
| Quantification & Metrics | 10% |
| Skills Relevance & Keywords | 12% |
| Tailoring to Target Role | 10% |
| ATS Optimization | 8% |
| Clarity & Conciseness | 10% |
| Consistency & Grammar | 9% |
| Professional Branding | 9% |

Scoring: each criterion 0–10, overall 0–100 (weighted). Readiness levels: not-ready (<50), needs-work (50–69), good (70–84), excellent (85+).

## License

Private project. All rights reserved.
