# Railway Deployment Guide

Complete guide for deploying Pro Boost to [Railway](https://railway.app/).

## Why Railway?

Railway is ideal for Pro Boost because:
- ✅ Simple GitHub integration with automatic deployments
- ✅ Built-in environment variable management
- ✅ Supports Node.js/Next.js natively
- ✅ Affordable pay-as-you-go pricing
- ✅ No need to manage containers or infrastructure
- ✅ Automatic HTTPS/SSL certificates

---

## Prerequisites

- Active GitHub repository with Pro Boost code
- Railway account ([Sign up free](https://railway.app/))
- Live Stripe API keys (not test keys)
- Active Google Gemini API key with billing enabled

---

## Deployment Steps

### Step 1: Connect GitHub Repository

1. Go to [railway.app](https://railway.app/)
2. Sign in with your GitHub account
3. Click **"New Project"** → **"Deploy from GitHub"**
4. Select your `personal-branding-package` repository
5. Click **"Deploy Now"**

Railway will automatically detect that this is a Node.js/Next.js project and configure build settings.

### Step 2: Configure Root Directory

Since your app is in the `pro-boost/` subdirectory, configure this in Railway:

1. In Railway dashboard, open your project
2. Go to **Settings** → **Root Directory**
3. Enter: `pro-boost`
4. Save changes

This tells Railway to build from the correct directory.

### Step 3: Add Environment Variables

1. In Railway dashboard, open your project
2. Click the **"Variables"** tab (or click your service and find Variables)
3. Add the following production environment variables:

```env
GOOGLE_GENERATIVE_AI_API_KEY=your_live_google_ai_key
STRIPE_SECRET_KEY=sk_live_your_live_stripe_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_live_stripe_key
NEXT_PUBLIC_APP_URL=https://your-app-domain.railway.app
```

⚠️ **Important:** Use **live Stripe keys**, not test keys. Test keys will fail in production.

### Step 4: Verify Build Configuration

Railway should auto-detect these settings. Verify:

1. **Build Command:** Should be `npm run build` or auto-detected
2. **Start Command:** Should be `npm start` or `node server.js`
3. **Node Version:** Should be 18+ (check `package.json`)

If you need to set these manually:
- Go to **Settings** → **Build** section
- Adjust as needed

### Step 5: Enable Automatic Deployments

By default, Railway deploys automatically when you push to your main branch.

To configure:
1. Go to **Settings** → **Deployments**
2. Enable/disable automatic deployments as needed
3. Choose which branches trigger deployments (typically `main` or `development`)

### Step 6: Deploy

Either:
- **Automatic:** Push code to your GitHub repository
  ```bash
  git push origin main
  ```
- **Manual:** Click **Deploy** button in Railway dashboard

Railway will:
1. Pull your code from GitHub
2. Run `npm install`
3. Run `npm run build`
4. Start the production server

Deployment typically takes 2-3 minutes.

### Step 7: Verify Deployment

Once deployment completes:

1. Railway provides a URL like: `https://your-app-name.railway.app`
2. Visit the URL to confirm the app loads
3. Test the complete workflow:
   - Select document types
   - Fill out the form
   - Try payment (use Stripe test card in dev, real cards in production)
   - Verify document generation works

---

## Custom Domain (Optional)

To use a custom domain instead of Railway's default domain:

1. In Railway dashboard, open your project
2. Go to **Settings** → **Domains**
3. Click **"Add Custom Domain"**
4. Enter your domain (e.g., `pro-boost.example.com`)
5. Copy the provided CNAME record
6. Add CNAME record to your DNS provider's settings
7. Wait for DNS propagation (5-30 minutes)

Then update `.env` variables if your domain changes.

---

## Environment Variables Reference

### Required for Production

```env
# Google Gemini AI - Must have billing enabled
GOOGLE_GENERATIVE_AI_API_KEY=sk-...

# Stripe - Use LIVE keys for production
STRIPE_SECRET_KEY=sk_live_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...

# App URL - Used for redirects and links
NEXT_PUBLIC_APP_URL=https://your-domain.railway.app
```

### Where to Get Live Keys

**Google Gemini AI:**
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create/select project
3. Enable Gemini API
4. Create API key
5. Enable billing on the project

**Stripe Live Keys:**
1. Go to [Stripe Dashboard](https://dashboard.stripe.com/)
2. Make sure you're in **Live Mode** (toggle in top-left)
3. Go to Developers → API keys
4. Copy your live Secret and Publishable keys
5. Ensure your Stripe account is fully verified

---

## Monitoring & Logs

### View Deployment Logs

1. In Railway dashboard, open your project
2. Click the service
3. Click **Logs** tab
4. See real-time build and runtime logs

### Monitor Performance

1. Go to **Metrics** tab to see:
   - CPU usage
   - Memory usage
   - Network traffic
   - Response times

### Common Issues in Logs

**`GOOGLE_GENERATIVE_AI_API_KEY not found`**
- Verify environment variable is set in Railway Variables
- Restart the deployment

**`stripe.errors.StripeError`**
- Check that you're using LIVE keys, not test keys
- Verify API keys are not expired or revoked

**`out of memory`**
- Railway's free tier has 512MB RAM
- Consider upgrading to paid plan or optimizing code

---

## Redeployment

### Automatic (Recommended)
- Push code to GitHub: `git push origin main`
- Railway automatically redeploys

### Manual
1. In Railway dashboard, click **Deploy** button
2. Or click **Redeploy Latest** in deployment history

### Rollback to Previous Deployment
1. Go to **Deployments** tab
2. Find the previous working deployment
3. Click the three dots (⋯) → **Redeploy**

---

## Database & Storage (Optional)

Currently, Pro Boost doesn't use a database. If you add one later:

1. In Railway dashboard, click **"+ New"**
2. Select database (PostgreSQL, MongoDB, MySQL, etc.)
3. Railway generates connection string
4. Add connection string to environment variables
5. Deploy with updated code

---

## Scaling & Performance

### Free Tier Considerations
- 5GB storage
- 512MB RAM
- Deployments only on free tier, compute is usage-based
- 100 hours/month included

### Upgrade for Production
1. Go to **Settings** → **Billing**
2. Add payment method
3. Railway bills only for actual usage (CPU time, bandwidth)
4. Average cost: $5-20/month depending on traffic

### Optimize Performance
- ✅ Next.js automatically optimizes for production
- ✅ Images are optimized via Next.js Image component
- ✅ Code splitting and dynamic imports reduce initial load

---

## Troubleshooting

### Build Fails

**Error: `npm install` fails**
- Check `package.json` is in `pro-boost/` directory
- Verify Node version compatibility
- Check for private dependencies requiring auth

**Error: `npm run build` fails**
- Verify all environment variables are set
- Check for TypeScript errors locally: `npm run build`
- Review build logs for specific error message

### Build Succeeds but App Won't Start

**Error: `npm start` fails**
- Check that start command is correct in `package.json`
- Verify all dependencies are installed
- Check logs for runtime errors

**Check logs:**
```bash
# In Railway dashboard
Logs tab → Find the error message
```

### Connection Issues

**Can't reach the app at the Railway URL**
- Wait a few minutes for DNS to propagate
- Check that deployment says "Success" in Railway dashboard
- Manually trigger redeploy if stuck

**API calls failing**
- Verify environment variables are set correctly
- Check API keys haven't expired
- Review error logs in Railway

### Payment Processing Issues

**Stripe errors**
- Ensure you're using LIVE keys, not test keys
- Verify Stripe account is fully verified
- Check Stripe webhook settings if needed later

**Document generation timeouts**
- Google AI API may take 10-30 seconds per document
- Consider upgrading Railway plan if timeouts persist

---

## Useful Commands

For local testing before deployment:
```bash
cd pro-boost

# Test production build locally
npm run build

# Test production server locally
npm run start

# Check environment setup
echo $GOOGLE_GENERATIVE_AI_API_KEY
echo $STRIPE_SECRET_KEY
```

---

## Next Steps

After successful deployment:

1. **Test thoroughly** - Go through complete workflow on production
2. **Monitor logs** - Check Railway logs for any errors
3. **Set up backups** - If adding database later
4. **Monitor costs** - Check Railway billing dashboard
5. **Share with team** - Use the Railway URL to share live app

## Support

- [Railway Documentation](https://docs.railway.app/)
- [Railway Community Discord](https://discord.gg/railway)

