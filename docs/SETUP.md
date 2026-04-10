# Setup Guide

Complete guide for setting up Pro Boost — AI Resume Optimizer for local development.

## Prerequisites

| Requirement | Version | Notes |
|-------------|---------|-------|
| **Node.js** | 18+ | LTS recommended (20.x or 22.x) |
| **npm** | 9+ | Comes with Node.js |
| **Git** | Any | For cloning the repository |
| **Stripe account** | — | [dashboard.stripe.com](https://dashboard.stripe.com) |
| **Together AI account** | — | [api.together.ai](https://api.together.ai) |
| **Vercel KV** (optional) | — | For production rate limiting; falls back to in-memory locally |

## Quick Setup

### 1. Clone Repository

```bash
git clone https://github.com/miguelareias2001/personal-branding-package.git
cd personal-branding-package/pro-boost
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local` with your API keys (see [Environment Variables](#environment-variables) below).

### 4. Start Development Server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to access the app.

---

## Environment Variables

### Required

| Variable | Description | Example |
|----------|-------------|---------|
| `TOGETHER_API_KEY` | Together AI API key | `a1b2c3d4...` |
| `STRIPE_SECRET_KEY` | Stripe secret key | `sk_test_...` or `sk_live_...` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key | `pk_test_...` or `pk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret | `whsec_...` |
| `JWT_SECRET` | Random string (32+ chars) for signing JWT credit tokens | `openssl rand -hex 32` |

### Optional

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_APP_URL` | Public app URL for redirects and links | `http://localhost:3000` |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile server-side secret | — (CAPTCHA disabled) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile client-side site key | — (CAPTCHA disabled) |
| `CRON_SECRET` | Bearer token for `/api/cron/cleanup-payment-intents` | — (cron auth disabled) |
| `TOGETHER_MODEL_GENERATION` | Override AI model for generation | `Qwen/Qwen3.5-9B` |
| `TOGETHER_MODEL_EVALUATION` | Override AI model for evaluation | `Qwen/Qwen3.5-9B` |

### Example `.env.local`

```env
# Required
TOGETHER_API_KEY=your_together_ai_api_key_here
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_signing_secret
JWT_SECRET=your_random_32_char_secret_here

# Optional
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Generating a JWT Secret

```bash
openssl rand -hex 32
```

---

## Account Setup

### Together AI

1. Go to [api.together.ai](https://api.together.ai) and sign up
2. Navigate to **Settings → API Keys**
3. Create a new API key
4. Add to `.env.local` as `TOGETHER_API_KEY`

The app uses the `Qwen/Qwen3.5-9B` model by default. You can override this with `TOGETHER_MODEL_GENERATION` or `TOGETHER_MODEL_EVALUATION`.

### Stripe

1. Go to [dashboard.stripe.com](https://dashboard.stripe.com) and sign up
2. Navigate to **Developers → API keys**
3. Copy your test keys (`sk_test_...` and `pk_test_...`)
4. Add to `.env.local`

### Stripe Webhook (Local Development)

For local webhook testing, use the Stripe CLI:

```bash
# Install Stripe CLI
# macOS: brew install stripe/stripe-cli/stripe

# Forward webhooks to local server
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

The CLI outputs a webhook signing secret — add it to `.env.local` as `STRIPE_WEBHOOK_SECRET`.

Test webhook delivery:
```bash
stripe trigger payment_intent.succeeded
```

---

## npm Scripts

```bash
npm run dev       # Start development server on http://localhost:3000
npm run build     # Build for production (~30 seconds)
npm start         # Start production server
npm run lint      # Run ESLint
```

---

## Project Structure

```
pro-boost/
├── app/
│   ├── page.tsx                          # Home — credit packs + CTA
│   ├── layout.tsx                        # Root layout (ThemeProvider, ErrorBoundary, CookieConsent)
│   ├── globals.css                       # CSS variables (Tailwind + shadcn/ui)
│   ├── evaluate/page.tsx                 # Resume upload + evaluation results with radar chart
│   ├── generate/page.tsx                 # AI resume generation + PDF download
│   ├── checkout/page.tsx                 # Stripe payment form + Turnstile CAPTCHA
│   ├── pricing/page.tsx                  # Standalone pricing page
│   ├── form/page.tsx                     # Legacy form (not primary flow)
│   ├── styles/page.tsx                   # Legacy style selection (not primary flow)
│   ├── privacy-policy/page.tsx           # Legal: Privacy Policy
│   ├── terms/page.tsx                    # Legal: Terms of Service
│   ├── cookies/page.tsx                  # Legal: Cookie Policy
│   ├── imprint/page.tsx                  # Legal: Imprint
│   ├── data-processing-addendum/         # Legal: Data Processing Addendum
│   └── api/
│       ├── generate-document/route.ts    # POST — AI resume generation
│       ├── evaluate-resume/route.ts      # POST — Resume evaluation (consumes 1 credit)
│       ├── create-payment-intent/route.ts # POST — Stripe PaymentIntent creation
│       ├── credits/
│       │   ├── balance/route.ts          # GET — Credit balance check
│       │   ├── confirm/route.ts          # POST — Mint credits after payment
│       │   └── recover/route.ts          # POST — Recover lost credits
│       ├── webhooks/stripe/route.ts      # POST — Stripe webhook handler
│       ├── csrf-token/route.ts           # GET — CSRF token issuance
│       └── cron/
│           └── cleanup-payment-intents/route.ts  # GET — Cancel abandoned payments
├── components/
│   ├── credit-balance.tsx                # Credit count popover
│   ├── credit-recovery.tsx               # Credit recovery UI
│   ├── cookie-consent.tsx                # GDPR cookie consent banner
│   ├── error-boundary.tsx                # Error boundary with Try Again + Go Home
│   ├── theme-toggle.tsx                  # Sun/Moon toggle button
│   ├── theme-switcher.tsx                # Dropdown (Light/Dark/System)
│   ├── workflow-progress.tsx             # Step indicator for 3-step workflow
│   ├── legal/LegalPageLayout.tsx         # Shared legal page layout
│   ├── sections/hero.tsx                 # (Empty placeholder)
│   └── evaluate/
│       ├── ScoreOverview.tsx             # Animated circular score display
│       └── RadarChart.tsx                # recharts radar chart for criteria
├── lib/
│   ├── together-client.ts                # Together AI SDK client + model config
│   ├── pricing.ts                        # Credit pack definitions (4 packs)
│   ├── credits.ts                        # JWT credit token minting and verification
│   ├── credit-cookie.ts                  # HttpOnly cookie management for credit tokens
│   ├── stripe-credits.ts                 # Stripe metadata backup for credits
│   ├── stripe.ts                         # Stripe client initialization
│   ├── csrf.ts                           # CSRF double-submit implementation
│   ├── csrf-client.ts                    # Client-side CSRF helper
│   ├── turnstile.ts                      # Cloudflare Turnstile verification
│   ├── rate-limit.ts                     # KV-backed rate limiting
│   ├── sanitize-config.ts                # HTML sanitization config (sanitize-html)
│   ├── errors.ts                         # Custom error class hierarchy
│   ├── consumed-tokens.ts                # JTI deduplication tracking
│   ├── claim-lock.ts                     # Distributed locking via KV
│   ├── extract-text.ts                   # PDF (unpdf) and DOCX (mammoth) text extraction
│   ├── validate-email.ts                 # Email validation utility
│   ├── legal-constants.ts                # Company info and legal data
│   ├── types.ts                          # TypeScript type definitions
│   └── kv.ts                             # Vercel KV client with circuit breaker
├── middleware.ts                          # CSRF middleware
├── next.config.mjs                       # Security headers, unoptimized images
├── vercel.json                           # Cron jobs (hourly payment cleanup)
├── tailwind.config.ts                    # Tailwind CSS configuration
├── package.json
└── .env.example
```

---

## Development Workflow

1. **Start the dev server:** `npm run dev`
2. **Open the app:** http://localhost:3000
3. **Test the flow:**
   - Purchase a credit pack on the homepage (use Stripe test card `4242 4242 4242 4242`)
   - Evaluate a resume at `/evaluate` (upload a PDF or paste text)
   - Generate an improved resume at `/generate` and download as PDF
4. **Check for errors:** ESLint runs in the terminal; browser console shows client errors

### Stripe Test Cards

| Card Number | Result |
|-------------|--------|
| `4242 4242 4242 4242` | Success |
| `4000 0025 0000 3155` | Requires authentication |
| `4000 0000 0000 9995` | Declined |

Use any future expiry date and any 3-digit CVC.

---

## Troubleshooting

### Node.js Version Error

```
Error: This package requires Node.js version 18 or later
```

**Fix:** Update Node.js from [nodejs.org](https://nodejs.org).

### Package Installation Fails

```
npm ERR! peer dep missing
```

**Fix:** Clean install:
```bash
rm -rf node_modules package-lock.json
npm install
```

### Environment Variables Not Loading

```
Error: Together AI API key not configured
```

**Fix:**
- Verify `.env.local` is in the `pro-boost/` directory (not the repo root)
- Check variable names match exactly (`TOGETHER_API_KEY`, not `GOOGLE_GENERATIVE_AI_API_KEY`)
- Restart the dev server: `npm run dev`

### Port 3000 Already in Use

```
Error: Port 3000 is already in use
```

**Fix:** Use a different port:
```bash
npm run dev -- -p 3001
```

### Build Errors

**Fix:** Clean rebuild:
```bash
rm -rf .next node_modules package-lock.json
npm install
npm run build
```

### Vercel KV Not Available Locally

The app gracefully falls back to in-memory rate limiting when `@vercel/kv` is not configured. For local development this is expected — rate limiting still works but resets on server restart.

### Getting Help

1. Check the browser console and terminal output
2. Verify all required environment variables are set
3. Review [docs/API.md](API.md) for endpoint behavior
4. Try a clean installation (see above)
