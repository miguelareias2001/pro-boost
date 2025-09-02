# Pro Boost - AI Document Generator

**ALWAYS follow these instructions first and fallback to search or bash commands only when you encounter unexpected information that does not match the info here.**

Pro Boost is a Next.js 15 application that generates professional documents (resumes, business cards, email signatures) using Google's Gemini AI and Stripe payment processing.

## Working Effectively

### Bootstrap and Setup
**CRITICAL**: Always work in the `pro-boost/` subdirectory - this is where the actual Next.js application lives, not the repository root.

```bash
# Navigate to the application directory
cd pro-boost/

# Install dependencies - takes ~90 seconds first time, ~10 seconds subsequent
npm install

# Copy environment template and configure API keys
cp .env.example .env.local
# Edit .env.local with your Google AI API key and Stripe keys
```

### Environment Variables Required
Add these to `.env.local` in the `pro-boost/` directory:
```env
# Required for document generation
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_api_key_here

# Required for payment processing  
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
```

**Get API keys from:**
- Google AI: https://makersuite.google.com/app/apikey
- Stripe: https://dashboard.stripe.com/apikeys (use test keys for development)

### Build and Test Commands

**Build the application:**
```bash
npm run build
```
- **TIMING**: Takes ~30 seconds. NEVER CANCEL - set timeout to 120+ seconds.
- **IMPORTANT**: Build succeeds even without valid API keys (expected behavior)
- **NOTE**: Build may show Stripe/Google AI errors during static generation - this is normal in development

**Run linting:**
```bash
npm run lint
```
- **TIMING**: Takes ~3 seconds. Set timeout to 30+ seconds.
- **NOTE**: Shows TypeScript warnings but does not block development
- **FIRST RUN**: Will prompt to configure ESLint - select "Strict (recommended)"

**Development server:**
```bash
npm run dev
```
- **TIMING**: Starts in ~2 seconds
- **URL**: http://localhost:3000
- **NOTE**: Application works for UI testing even with dummy API keys

## Manual Validation Scenarios

**ALWAYS test these scenarios after making changes:**

### 1. Homepage Navigation Test
- Visit http://localhost:3000
- Verify document type selection cards display correctly (Resume $5, Business Card $2, Email Signature $2)
- Test checkbox selection for document types
- Confirm theme toggle works (top-right corner)

### 2. Complete User Flow Test
- Select Resume checkbox on homepage
- Navigate through the application flow:
  1. Document type selection
  2. Style selection (/styles)
  3. Form input (/form)
  4. Payment/checkout (/checkout)
  5. Generation page (/generate)
- **NOTE**: Payment will fail with dummy keys but form validation should work
- **VALIDATION**: Each page should load without console errors

### 3. API Endpoint Validation
Test both API endpoints respond correctly:
```bash
# Test document generation endpoint (will fail with dummy keys - expected)
curl -X POST http://localhost:3000/api/generate-document \
  -H "Content-Type: application/json" \
  -d '{"type":"resume","formData":{"fullName":"Test"},"style":"modern","variation":1}'

# Test payment intent endpoint (will fail with dummy keys - expected)  
curl -X POST http://localhost:3000/api/create-payment-intent \
  -H "Content-Type: application/json" \
  -d '{"amount":500,"types":["resume"],"styles":["modern"],"formData":{"fullName":"Test"}}'
```
**EXPECTED BEHAVIOR**: Both should return error responses but with HTTP status codes (200/500), confirming endpoints are accessible

### 4. Build Validation Test
Test production build process:
```bash
npm run build
# Should complete successfully even with dummy API keys
# Look for "Route (app)" output showing all pages compiled
```

### 5. Clean Installation Test  
Validate from scratch setup:
```bash
# Start fresh
rm -rf node_modules package-lock.json .next
npm install        # Should complete in ~90 seconds
cp .env.example .env.local
# Add dummy keys to .env.local
npm run dev        # Should start in ~2 seconds
```

## Key Project Files and Navigation

### Application Structure (all paths relative to `pro-boost/`)
```
app/
├── api/                     # API endpoints (2 files)
│   ├── generate-document/   # AI document generation using Google Gemini
│   └── create-payment-intent/ # Stripe payment processing  
├── (pages)/                 # Main app pages
│   ├── checkout/           # Payment processing page
│   ├── form/               # User information input form
│   ├── generate/           # Document generation and download
│   └── styles/             # Style selection page
├── layout.tsx              # Root layout with theme provider
└── page.tsx                # Homepage with document type selection

components/ui/               # shadcn/ui components (reusable)
lib/utils.ts                 # Utility functions
styles/globals.css          # Global CSS with Tailwind
```

### Critical Files to Know
- **`app/page.tsx`** - Homepage with document type selection cards
- **`app/api/generate-document/route.ts`** - Core AI document generation logic
- **`app/api/create-payment-intent/route.ts`** - Stripe payment handling
- **`app/form/page.tsx`** - User input form with validation
- **`app/generate/page.tsx`** - Document generation with real-time progress
- **`package.json`** - Dependencies and npm scripts
- **`.env.local`** - Environment variables (create from .env.example)

## Pre-commit Validation

**ALWAYS run these commands before committing:**

```bash
# Format check and build validation
npm run lint        # Fix any new ESLint errors you introduced
npm run build       # NEVER CANCEL - takes ~20s, timeout 60+ seconds

# Manual testing (required)
npm run dev         # Test the development server
# Navigate to http://localhost:3000 and test the UI
```

## Common Development Tasks

### Adding New Document Types
1. Update `app/page.tsx` - add new document card
2. Modify `app/api/generate-document/route.ts` - add new case in switch statement
3. Update form fields in `app/form/page.tsx` if needed
4. Test the complete flow manually

### Styling Changes
1. Global styles: Edit `styles/globals.css` 
2. Component styles: Use Tailwind classes or shadcn/ui components
3. Theme variables: Modify CSS custom properties in `styles/globals.css`
4. **ALWAYS** test both light and dark themes using the toggle

### API Integration Changes
1. Google AI changes: Modify `app/api/generate-document/route.ts`
2. Stripe changes: Modify `app/api/create-payment-intent/route.ts` 
3. **VALIDATION**: Test with real API keys if modifying payment/AI logic
4. Environment variables: Update `.env.example` if adding new keys

## Troubleshooting Common Issues

### Build Failures
- **API key errors during build**: Normal behavior, build should complete successfully
- **TypeScript errors**: Run `npm run lint` to see specific issues
- **Dependency issues**: Delete `node_modules` and `package-lock.json`, run `npm install`

### Development Server Issues
- **Port 3000 in use**: Kill existing process or use different port with `PORT=3001 npm run dev`
- **Environment variables**: Ensure `.env.local` exists in `pro-boost/` directory
- **Module resolution**: Restart dev server after installing new dependencies

### Linting Issues
- **ESLint not configured**: Run `npm run lint` and select "Strict (recommended)" when prompted
- **Excessive warnings**: Focus on fixing errors first, warnings are acceptable
- **Missing dependencies**: Install with `npm install --save-dev eslint eslint-config-next`

## Documentation References

Comprehensive documentation exists in the `/docs` folder at repository root:
- **Installation Guide**: `docs/INSTALLATION.md` - Detailed setup instructions
- **Development Guide**: `docs/DEVELOPMENT.md` - Contributing guidelines
- **User Guide**: `docs/USER_GUIDE.md` - Application usage
- **API Documentation**: `docs/API.md` - API reference for 2 endpoints
- **Architecture**: `docs/ARCHITECTURE.md` - Technical overview
- **Deployment**: `docs/DEPLOYMENT.md` - Production deployment

## Performance and Timing

**Expected Command Times:**
- `npm install`: ~90 seconds (first time), ~10 seconds (subsequent)
- `npm run build`: ~30 seconds 
- `npm run lint`: ~3 seconds
- `npm run dev`: ~2 seconds to start
- Application navigation: Instantaneous on localhost

**CRITICAL TIMEOUT SETTINGS:**
- Build commands: **NEVER CANCEL** - Use 120+ second timeouts
- Install commands: Use 180+ second timeouts  
- Lint commands: Use 30+ second timeouts
- Dev server startup: Use 15+ second timeouts

## Tech Stack Summary
- **Next.js 15** - React framework with App Router
- **TypeScript 5** - Type safety
- **Google Gemini AI** - Document content generation
- **Stripe** - Payment processing with test/live key support
- **Tailwind CSS + shadcn/ui** - Styling and component system
- **jsPDF** - PDF generation for resumes
- **React Hook Form + Zod** - Form validation