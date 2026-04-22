# Getting Started with Pro Boost

**Pro Boost** is a credit-based AI Resume Optimizer. Users buy credits, submit resumes for AI-powered evaluation (10 criteria (each 0-10, overall 0-100)), and generate optimized resume PDFs in 6 visual styles.

## Prerequisites

- **Node.js** 18+ (LTS recommended)
- **Together AI** account with API key ([together.ai](https://together.ai))
- **Stripe** account in EUR ([stripe.com](https://stripe.com))

## Quick Start

```bash
# 1. Clone the repository
git clone <repo-url>
cd pro-boost

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env.local
# Edit .env.local (see Environment Variables below)

# 4. Start development server
npm run dev

# 5. Open http://localhost:3000
```

## Environment Variables

### Required

```bash
# Together AI — powers resume evaluation and generation
TOGETHER_API_KEY=your_together_api_key

# Stripe — payment processing (EUR account)
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# JWT — credit token signing
JWT_SECRET=your-random-secret-min-32-chars
```

### Optional

```bash
# Cloudflare Turnstile — bot protection on checkout
TURNSTILE_SECRET_KEY=0x4AAAAAAA...
NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAAA...

# Cron job authentication
CRON_SECRET=your-cron-secret

# AI model overrides (default: Qwen/Qwen3.5-9B)
TOGETHER_MODEL_GENERATION=Qwen/Qwen3.5-9B
TOGETHER_MODEL_EVALUATION=Qwen/Qwen3.5-9B

# App URL (for OAuth callbacks, webhooks)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## npm Scripts

```bash
npm run dev         # Start development server (http://localhost:3000)
npm run dev:restart  # Restart this repo's dev instance(s)
npm run build       # Production build
npm start           # Run production server
npm run lint        # Run ESLint
```

> Note: the restart helper relies on macOS/Unix tooling (`lsof` and shell commands), so it may not be reliable on Windows.

**Note**: Build ignores TypeScript and ESLint errors (`ignoreBuildErrors: true` in `next.config.mjs`). Fix errors anyway for better development experience.

## 3-Step Workflow

```
Step 1: Buy Credits
  Home page (/) → Select credit pack → /checkout → Stripe payment → Credits confirmed
  Credits: 1 (€2.00) | 3 (€5.99) | 10 (€17.99) | 25 (€39.99)

Step 2: Evaluate Resume
  /evaluate → Upload PDF or paste text → AI scores 10 criteria → Overall score (0-100)

Step 3: Generate Resume
  /generate → AI generates styled HTML → jsPDF converts to PDF → Download
  6 styles: modern | classic | creative | minimal | corporate | vibrant
```

## Architecture Overview

```
┌──────────────────────────────────────────────────┐
│            Pro Boost — AI Resume Optimizer        │
├──────────────────────────────────────────────────┤
│  Frontend: Next.js 15 App Router + TypeScript    │
│  UI: Radix UI + Tailwind CSS + shadcn/ui         │
│  Theme: next-themes (dark/light)                  │
├──────────────────────────────────────────────────┤
│  API Routes                                       │
│  • /api/evaluate-resume    (evaluation + credit)  │
│  • /api/generate-document  (generation, no cost)  │
│  • /api/create-payment-intent                     │
│  • /api/credits/confirm                           │
│  • /api/credits/balance                           │
│  • /api/credits/recover                           │
│  • /api/webhooks/stripe                           │
├──────────────────────────────────────────────────┤
│  External Services                                │
│  • Together AI (Qwen/Qwen3.5-9B)                 │
│  • Stripe (EUR payments)                          │
└──────────────────────────────────────────────────┘
```

## Key Directories

```
pro-boost/
├── app/
│   ├── page.tsx              # Home — credit packs, hero
│   ├── evaluate/page.tsx     # Resume evaluation form + results
│   ├── generate/page.tsx     # Resume generation + PDF download
│   ├── checkout/page.tsx     # Stripe checkout
│   └── api/
│       ├── evaluate-resume/route.ts   # AI evaluation endpoint
│       ├── generate-document/route.ts # AI generation endpoint
│       ├── create-payment-intent/route.ts
│       ├── credits/
│       │   ├── confirm/route.ts       # 3-phase credit claim
│       │   ├── balance/route.ts       # Read credit balance
│       │   └── recover/route.ts       # Recover lost credits
│       └── webhooks/stripe/route.ts
├── components/ui/            # Radix UI primitives
├── lib/
│   ├── pricing.ts            # CREDIT_PACKS definitions
│   ├── types.ts              # TypeScript types
│   └── utils.ts              # Utility functions (cn, etc.)
└── docs/                     # This documentation
```

## Development Tips

### Credit Token System

Credits are tracked via JWT tokens stored in HttpOnly cookies:

- **Cookie name**: `__Host-credit-token`
- **Algorithm**: HS256
- **Expiry**: 90 days
- **Payload**: `{ purchaseId, email, packId, creditsTotal, creditsUsed }`

The `useCredit()` function in the evaluation endpoint:
1. Reads JWT from cookie
2. Validates balance (`creditsUsed < creditsTotal`)
3. Cross-checks Stripe for payment status
4. Increments `creditsUsed` by 1
5. Rotates the JWT (new token, updated balance)
6. Tracks JTI in KV store (24h TTL) to prevent replay

### localStorage Keys

The app uses these localStorage keys for client-side state:

| Key | Set By | Read By | Content |
|---|---|---|---|
| `"formData"` | `/evaluate` (post-evaluation) | `/generate` | Parsed resume data |
| `"selectedStyles"` | `/styles` (legacy) or default | `/generate` | Array of style names |
| `"evaluationSummary"` | `/evaluate` | `/generate` | Evaluation context summary |

### AI Configuration

Both evaluation and generation use Together AI with the same model:

```typescript
model: "Qwen/Qwen3.5-9B"
temperature: 0.7
```

Differences:
- **Evaluation**: `max_tokens: 8192` (detailed analysis)
- **Generation**: `max_tokens: 4096` (HTML output), `reasoning: { enabled: false }`

### Dark Mode

Use CSS variables in `hsl(var(--name))` format, not hardcoded colors:

```tsx
// Correct
<div className="bg-background text-foreground">

// Avoid
<div className="bg-white dark:bg-gray-900">
```

### One-Time Generation Guard

Use `useRef` to prevent duplicate API calls in React StrictMode:

```typescript
const hasStarted = useRef(false)

useEffect(() => {
  if (hasStarted.current) return
  hasStarted.current = true
  // Start generation
}, [])
```

## Deployment

### Vercel (Recommended)

```bash
npm run build        # Verify build succeeds
# Push to GitHub → Vercel auto-deploys
```

### Environment Variables for Production

Set all required variables in your deployment platform. Additionally:

1. **Stripe Webhook**: Configure endpoint pointing to `/api/webhooks/stripe`
2. **Stripe Webhook Secret**: Update `STRIPE_WEBHOOK_SECRET` with production value
3. **NEXT_PUBLIC_APP_URL**: Set to production domain

### Stripe Setup

1. Create a Stripe account set to EUR currency
2. Create products/prices matching the 4 credit packs
3. Set up webhook endpoint for `payment_intent.succeeded` events
4. Use test keys during development, live keys for production

---

*Last Updated: April 2026*
