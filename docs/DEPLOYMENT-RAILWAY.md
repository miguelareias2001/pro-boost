# Deployment Guide

Complete guide for deploying Pro Boost — AI Resume Optimizer to production. Covers **Vercel** (recommended) and **Railway** (alternative).

---

## Vercel (Recommended)

Vercel is the primary deployment target because the app uses `@vercel/kv` for Redis-backed rate limiting, distributed locks, and Vercel Cron for scheduled cleanup.

### Why Vercel?

- ✅ Native `@vercel/kv` integration (Redis for rate limiting, token dedup, distributed locks)
- ✅ Built-in cron jobs via `vercel.json` (hourly payment cleanup)
- ✅ Zero-config Next.js deployment
- ✅ Edge network with automatic HTTPS
- ✅ Preview deployments on every PR

### Prerequisites

- Active GitHub repository
- Vercel account ([vercel.com](https://vercel.com))
- Live Stripe API keys
- Active Together AI API key

### Step 1: Create KV Store

1. Go to [vercel.com/dashboard](https://vercel.com/dashboard)
2. Open your project → **Storage** tab
3. Create a new **KV (Redis)** store
4. Link it to your project
5. Vercel automatically injects `KV_REST_API_URL` and `KV_REST_API_TOKEN` environment variables

### Step 2: Import Project

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your GitHub repository
3. Set **Root Directory** to `pro-boost`
4. Framework Preset: **Next.js** (auto-detected)
5. Click **Deploy**

### Step 3: Configure Environment Variables

In your Vercel project → **Settings → Environment Variables**, add:

```env
# Required
TOGETHER_API_KEY=your_together_ai_key
STRIPE_SECRET_KEY=sk_live_your_live_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_live_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
JWT_SECRET=your_32_char_random_string

# Recommended
NEXT_PUBLIC_APP_URL=https://your-domain.vercel.app
CRON_SECRET=your_random_cron_secret

# Optional (enable CAPTCHA)
TURNSTILE_SECRET_KEY=your_turnstile_secret
NEXT_PUBLIC_TURNSTILE_SITE_KEY=your_turnstile_site_key
```

⚠️ **Use live Stripe keys** (`sk_live_` / `pk_live_`) for production.

### Step 4: Configure Stripe Webhook

1. Go to [Stripe Dashboard → Webhooks](https://dashboard.stripe.com/webhooks)
2. Click **Add endpoint**
3. Set URL to: `https://your-domain.vercel.app/api/webhooks/stripe`
4. Select event: `payment_intent.succeeded`
5. Copy the signing secret (`whsec_...`) and add as `STRIPE_WEBHOOK_SECRET`

### Step 5: Verify Cron Job

The `vercel.json` already defines the hourly cleanup cron:

```json
{
  "crons": [{
    "path": "/api/cron/cleanup-payment-intents",
    "schedule": "0 * * * *"
  }]
}
```

Ensure `CRON_SECRET` is set so the endpoint can authenticate the request.

### Step 6: Verify Deployment

1. Visit your Vercel URL
2. Test the complete workflow:
   - Purchase a credit pack
   - Evaluate a resume at `/evaluate`
   - Generate an improved resume at `/generate`
   - Download the PDF

---

## Railway (Alternative)

Railway is a viable alternative, but **note**: `@vercel/kv` features degrade to an in-memory fallback. Rate limiting still works but resets on server restart and is not shared across instances.

### Prerequisites

- Active GitHub repository
- Railway account ([railway.app](https://railway.app))
- Live Stripe API keys
- Active Together AI API key

### Step 1: Connect Repository

1. Go to [railway.app](https://railway.app) and sign in with GitHub
2. Click **New Project → Deploy from GitHub**
3. Select your `personal-branding-package` repository

### Step 2: Configure Root Directory

1. Open your project in Railway dashboard
2. Go to **Settings → Root Directory**
3. Enter: `pro-boost`
4. Save

### Step 3: Add Environment Variables

In Railway → **Variables** tab, add:

```env
# Required
TOGETHER_API_KEY=your_together_ai_key
STRIPE_SECRET_KEY=sk_live_your_live_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_live_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
JWT_SECRET=your_32_char_random_string

# Recommended
NEXT_PUBLIC_APP_URL=https://your-app.railway.app
CRON_SECRET=your_random_cron_secret
```

### Step 4: Verify Build Configuration

Railway auto-detects Next.js. Verify:

- **Build Command:** `npm run build` (auto-detected)
- **Start Command:** `npm start` (auto-detected)
- **Node Version:** 18+

### Step 5: Deploy

Railway deploys automatically when you push to your main branch:

```bash
git push origin main
```

Or trigger a manual deploy from the Railway dashboard.

### KV Limitations on Railway

Without Vercel KV, the following degrade gracefully:

| Feature | Vercel (with KV) | Railway (fallback) |
|---------|-------------------|---------------------|
| Rate limiting | Redis-backed, persistent | In-memory, resets on restart |
| Token dedup (JTI) | Persistent across deploys | In-memory, lost on restart |
| Distributed locks | Multi-instance safe | Single-instance only |
| Cron cleanup | Native via `vercel.json` | Requires external scheduler |

For production on Railway, consider adding a Redis addon for proper KV functionality.

### Cron Job Setup on Railway

Railway does not support `vercel.json` cron jobs. Set up an external scheduler to call:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  https://your-app.railway.app/api/cron/cleanup-payment-intents
```

Options:
- **GitHub Actions** — schedule a workflow with `cron`
- **cron-job.org** — free external cron service
- **Railway cron addon** — if available in your plan

### Custom Domain (Optional)

1. In Railway dashboard → **Settings → Domains**
2. Click **Add Custom Domain**
3. Enter your domain and add the provided CNAME record to your DNS

---

## Post-Deployment Checklist

- [ ] App loads at the production URL
- [ ] Credit pack purchase completes with a real card
- [ ] Stripe webhook is receiving events (check Stripe Dashboard → Webhooks)
- [ ] Resume evaluation at `/evaluate` works end-to-end
- [ ] Resume generation at `/generate` produces a downloadable PDF
- [ ] Credit balance updates after purchase and evaluation
- [ ] Dark/light mode toggle works
- [ ] Legal pages load correctly (`/privacy-policy`, `/terms`, `/cookies`, `/imprint`)
- [ ] Rate limiting is active (test with rapid requests)
- [ ] Cron cleanup is running (check logs for hourly activity)

## Monitoring

### Vercel

- **Logs:** Project → **Deployments** → click deployment → **Logs**
- **Analytics:** Project → **Analytics** tab
- **Functions:** Project → **Functions** tab for API route metrics

### Railway

- **Logs:** Service → **Logs** tab
- **Metrics:** Service → **Metrics** tab (CPU, memory, network)

### Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `TOGETHER_API_KEY not found` | Missing env var | Add to platform env vars and redeploy |
| `Stripe signature verification failed` | Wrong webhook secret | Update `STRIPE_WEBHOOK_SECRET` |
| `JWT_SECRET not set` | Missing env var | Generate with `openssl rand -hex 32` |
| `KV_REST_API_URL not found` | No KV store linked (Vercel) | Create and link a KV store |
| `502 Bad Gateway` on evaluation | Together AI unavailable | Check Together AI status page |
| Rate limits not persisting | Running on Railway without KV | Add Redis addon or switch to Vercel |

## Useful Commands

Test production build locally before deploying:

```bash
# From pro-boost/ directory
npm run build    # Verify build succeeds
npm start        # Test production server locally
npm run lint     # Check for lint errors
```
