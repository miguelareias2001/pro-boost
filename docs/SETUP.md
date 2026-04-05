# Setup Guide

Complete guide for setting up Pro Boost for local development.

## System Requirements

- **Node.js**: Version 18.17 or later
- **Package Manager**: npm (comes with Node.js) or pnpm
- **Operating System**: Windows, macOS, or Linux
- **Browser**: Modern web browser (Chrome, Firefox, Safari, Edge)
- **Git**: For cloning the repository

## Quick Setup (5 minutes)

### 1. Clone Repository

```bash
git clone https://github.com/miguelareias2001/personal-branding-package.git
cd personal-branding-package/pro-boost
```

### 2. Install Dependencies

Using npm (standard):
```bash
npm install
```

Using pnpm (faster, recommended):
```bash
pnpm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the `pro-boost` directory:

```bash
cp .env.example .env.local
```

Edit `.env.local` with your API keys:

```env
# Google AI API Key (Required)
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_api_key_here

# Stripe API Keys (Required)
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key

# Optional
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Start Development Server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to access the application.

---

## Detailed Configuration

### Google Gemini AI Setup

1. **Visit Google AI Studio**
   - Navigate to [https://makersuite.google.com/app/apikey](https://makersuite.google.com/app/apikey)
   - Sign in with your Google account

2. **Create API Key**
   - Click "Create API Key"
   - Select an existing project or create a new one
   - Copy the generated key

3. **Enable Billing** (if required)
   - Some API usage may require billing to be enabled
   - Follow the prompts in Google Cloud Console

4. **Add to `.env.local`**
   ```env
   GOOGLE_GENERATIVE_AI_API_KEY=your_key_here
   ```

### Stripe Payment Setup

1. **Create Stripe Account**
   - Go to [https://stripe.com](https://stripe.com)
   - Sign up or log in to your account

2. **Get Test API Keys**
   - Go to Stripe Dashboard → Developers → API keys
   - Copy your test keys (start with `pk_test_` and `sk_test_`)
   - Use test keys for development

3. **Add to `.env.local`**
   ```env
   STRIPE_SECRET_KEY=sk_test_your_key
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_key
   ```

4. **For Production** (when deploying)
   - Use live keys (start with `pk_live_` and `sk_live_`)
   - Never commit live keys to version control

### Stripe Webhook Setup

Webhooks enable automatic credit activation when payments succeed — even if the user's browser crashes before confirmation completes.

1. **Get Webhook Signing Secret**
   - Go to Stripe Dashboard → Developers → Webhooks
   - Click "Add endpoint"
   - Set endpoint URL to: `https://your-domain.com/api/webhooks/stripe`
   - Select event: `payment_intent.succeeded`
   - Copy the "Signing secret" (starts with `whsec_`)

2. **Add to `.env.local`**
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_your_signing_secret_here
   ```

3. **Local Development** (using Stripe CLI)
   - Install the [Stripe CLI](https://stripe.com/docs/stripe-cli)
   - Forward webhook events to your local server:
     ```bash
     stripe listen --forward-to localhost:3000/api/webhooks/stripe
     ```
   - The CLI outputs a webhook signing secret — add it to `.env.local`
   - Use `stripe trigger payment_intent.succeeded` to test webhook delivery

4. **Production Setup**
   - Create the webhook endpoint in Stripe Dashboard with your live domain
   - Use the live signing secret in your production environment variables
   - Stripe will retry failed webhooks for up to 3 days

---

## Verification

Verify your installation is complete:

### Check Dependencies
```bash
npm list
```

### Run Build Test
```bash
npm run build
```

This should complete successfully even with test API keys. Build time: ~30 seconds.

### Run Linting
```bash
npm run lint
```

### Test Application
1. Navigate to http://localhost:3000
2. Select document types (Resume, Business Card, Email Signature)
3. Click through style selection
4. Fill out the form with test data
5. Verify no console errors

---

## Available Commands

```bash
npm run dev       # Start development server (localhost:3000)
npm run build     # Build for production
npm run start     # Start production server
npm run lint      # Run ESLint linter
```

---

## Project Structure

```
pro-boost/
├── app/
│   ├── api/
│   │   ├── generate-document/     # AI document generation
│   │   └── create-payment-intent/ # Stripe payments
│   ├── checkout/                  # Payment page
│   ├── form/                      # User information form
│   ├── generate/                  # Document generation & download
│   ├── styles/                    # Style selection
│   ├── layout.tsx                 # Root layout with theme
│   └── page.tsx                   # Home page
├── components/                    # React components
├── lib/                           # Utilities
├── styles/                        # Global CSS
└── package.json                   # Dependencies
```

Key files to know:
- **`app/page.tsx`** - Homepage with document type selection
- **`app/api/generate-document/route.ts`** - AI document generation using Google Gemini
- **`app/api/create-payment-intent/route.ts`** - Stripe payment processing
- **`app/form/page.tsx`** - User information input form
- **`app/generate/page.tsx`** - Document generation and download

---

## Troubleshooting

### Node.js Version Error
```
Error: This package requires Node.js version 18.17 or later
```
**Solution:** Update Node.js from [nodejs.org](https://nodejs.org)

### Package Installation Fails
```
npm ERR! peer dep missing
```
**Solution:** Remove and reinstall dependencies:
```bash
rm -rf node_modules package-lock.json
npm install
```

### Environment Variables Not Loading
```
Error: Google API key not configured
```
**Solution:**
- Verify `.env.local` is in the `pro-boost/` directory (not root)
- Check variable names match exactly
- Restart the development server: `npm run dev`

### Port 3000 Already in Use
```
Error: Port 3000 is already in use
```
**Solution:** Use a different port:
```bash
npm run dev -- -p 3001
```

### TypeScript or Build Errors
**Solution:**
```bash
rm -rf .next node_modules package-lock.json
npm install
npm run build
```

### API Errors During Build
Build errors related to Google AI or Stripe are **normal** during development. The build completes successfully even with test keys.

### Getting Help
1. Check the browser console and terminal output
2. Verify all prerequisites are installed
3. Ensure environment variables are correctly set
4. Try a clean installation (see above)
5. Review troubleshooting sections in the relevant documentation

---

## Next Steps

After setup is complete:

1. **Learn the Workflow:** Read the detailed workflow documentation in `pro-boost/docs/`
2. **Understand the API:** Check `docs/API.md` for endpoint documentation
3. **Deploy:** See `docs/DEPLOYMENT-RAILWAY.md` for production deployment
4. **Contribute:** Review `pro-boost/docs/` for feature-specific documentation
