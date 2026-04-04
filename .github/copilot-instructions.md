# Pro Boost - AI Document Generator

**ALWAYS follow these instructions first and fallback to search or bash commands only when you encounter unexpected information that does not match the info here.**

Pro Boost is a Next.js 15 SaaS application that generates professional documents (resumes, business cards, email signatures) using Google's Gemini AI with Stripe payment processing. It features a 5-step user workflow: document selection → form input → style selection → payment → generation/download.

## Critical: Working Directory

**ALWAYS work in `pro-boost/` subdirectory** - this is the Next.js application root, not the repository root. All commands, file paths, and operations are relative to `pro-boost/`.

```bash
cd pro-boost/  # Start here
npm install    # ~90s first time
cp .env.example .env.local
npm run dev    # http://localhost:3000
```

## Architecture Patterns

### 1. User Workflow State Management (Cross-Page Data Flow)
The app uses **localStorage** for state persistence across the 5-step workflow:

**State Keys:**
- `formData` - User information from form (persists through checkout/generation)
- `selectedStyles` - Selected style variants (max 3)
- `selectedTypes` - Document types chosen on homepage

**Critical Flow:**
```
app/page.tsx → [types=resume,business-card]
  ↓ localStorage + URL params
app/form/page.tsx → saves formData to localStorage
  ↓ reads types from params
app/styles/page.tsx → saves selectedStyles to localStorage
  ↓ calculates price (docs × styles)
app/checkout/page.tsx → reads all state for payment
  ↓ Stripe validates amount
app/generate/page.tsx → reads state, generates sequentially
  ↓ calls API for each doc×style combination
```

**Pattern:** Each page validates state from previous steps and redirects to homepage if missing. Never pass sensitive data through URL params - use localStorage.

### 2. AI Document Generation Strategy (Strict Constraints)
`app/api/generate-document/route.ts` uses a **constraint-based prompting** pattern unique to this project:

**Key Techniques:**
- `STRICT_OUTPUT_CONSTRAINTS` - Reusable template enforcing inline CSS, no external assets, self-contained HTML
- `getStyleInstructions()` - Style-specific system prompts (6 variants: modern/classic/creative/minimal/corporate/vibrant)
- `getResumeStyleTokens()` - Explicit design tokens (colors, fonts, spacing) to force visual differentiation
- **3 variations per style** - Same prompt generates 3 times with `variation` parameter for diversity

**Why This Matters:** Without explicit tokens, Gemini generates visually similar outputs. The tokens ensure each style is genuinely distinct.

**Example Implementation:**
```typescript
const tokens = getResumeStyleTokens(style)  // Explicit: #3B82F6, Arial, 12px radius
const prompt = `Create resume using these EXACT tokens: ${JSON.stringify(tokens)}`
// This forces Gemini to respect design specifications
```

### 3. Pricing and Payment Architecture (EUR with Bundle Logic)
`lib/pricing.ts` + `app/api/create-payment-intent/route.ts` work together:

**Pricing Rules (Hardcoded):**
- Individual: Resume €4.99, Business Card €3.99, Email Signature €3.99
- Bundle "all 3": €8.99 (saves €3.98)
- Bundle "resume + card": €7.99
- Service "resume-evaluation": €3.99 (standalone, no bundle)

**Critical Pattern:**
```typescript
// Frontend calculates price
const price = calculatePrice(types)  // Returns EUR
const cents = euroToCents(price)     // Convert for Stripe

// Backend VALIDATES amount matches
const expectedAmount = euroToCents(calculatePrice(types))
if (amount !== expectedAmount) return error  // Prevents price tampering
```

**Currency:** Always EUR, always in cents for Stripe. Never store prices in state - recalculate from types.

### 4. Sequential Document Generation (Progress Tracking)
`app/generate/page.tsx` generates documents **sequentially** (not parallel) to show progress:

**Pattern:**
```typescript
for (const type of selectedTypes) {
  for (const style of selectedStyles) {
    setCurrentStep(`Generating ${type} - ${style}`)
    const result = await fetch('/api/generate-document', {...})
    setProgress((completed / total) * 100)
    setGeneratedFiles(prev => [...prev, newFile])
  }
}
```

**Why Sequential:** Real-time progress feedback is UX priority. Parallel would complete faster but provide no intermediate updates. Each generation takes 3-8 seconds with Gemini.

### 5. Environment-Aware Build Behavior
**CRITICAL QUIRK:** `npm run build` succeeds even with dummy/missing API keys. This is intentional:

**Reason:** Next.js 15 attempts static generation at build time. API routes return errors during build phase, but this doesn't fail the build. Runtime API calls use actual keys.

**Implication:** Always test with `npm run dev` and real API calls, not just successful builds.

## Context7 MCP — Required for Code Implementation

Before writing or modifying code that uses external libraries (Next.js, Stripe, Radix UI, Tailwind, React Hook Form, Zod, jsPDF, etc.), you **MUST** use Context7 MCP to fetch current, version-specific documentation. This ensures API calls, configurations, and patterns are accurate. Never assume library behavior from training data — always verify with Context7 first.

## Essential Commands

```bash
# Development (starts in ~2s)
npm run dev  # http://localhost:3000

# Production build (~30s, NEVER CANCEL)
npm run build

# Linting (~3s)
npm run lint

# API testing with curl
curl -X POST http://localhost:3000/api/generate-document \
  -H "Content-Type: application/json" \
  -d '{"type":"resume","formData":{"fullName":"Test User","email":"test@example.com","phone":"123","address":"City","professionalSummary":"Summary here","experience":[],"education":[],"skills":[]},"style":"modern","variation":1}'
```

## Environment Setup (.env.local in pro-boost/)

```env
# Required: Get from https://makersuite.google.com/app/apikey
GOOGLE_GENERATIVE_AI_API_KEY=your_key

# Required: Get from https://dashboard.stripe.com/apikeys (use sk_test_/pk_test_ for dev)
STRIPE_SECRET_KEY=sk_test_your_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_key

# Optional
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Key Files by Domain

### Core Workflow Pages (app/)
- `page.tsx` - Document selection (homepage) with pricing cards and bundle logic
- `form/page.tsx` - Multi-step form with React Hook Form, dynamic arrays (experience/education), localStorage persistence
- `styles/page.tsx` - Style picker (max 3 styles), price calculation, preview components
- `checkout/page.tsx` - Stripe Elements integration, payment intent creation
- `generate/page.tsx` - Sequential generation loop, progress tracking, file downloads

### API Routes (app/api/)
- `generate-document/route.ts` - Gemini AI integration with constraint-based prompting (see Architecture #2 above)
- `create-payment-intent/route.ts` - Stripe payment validation with amount verification (see Architecture #3 above)
- `evaluate-resume/route.ts` - Bonus feature: AI resume analysis (8 criteria scoring)

### Business Logic (lib/)
- `types.ts` - TypeScript interfaces (FormData, DocumentType, StyleType, GeneratedFile)
- `pricing.ts` - Bundle pricing calculations, EUR to cents conversion, price validation
- `utils.ts` - Tailwind cn() helper and utility functions

### Infrastructure
- `app/layout.tsx` - Theme provider (next-themes), error boundary, i18n wrapper
- `app/i18n.ts` - i18next configuration (en/de locales)
- `components/ui/` - shadcn/ui components (30+ Radix UI primitives)
- `tailwind.config.ts` - Extended theme with CSS variables in HSL format

## Type System & Data Flow

**Core Types** (`lib/types.ts`):
```typescript
DocumentType = "resume" | "business-card" | "email-signature"
StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"

FormData {
  // Always required
  fullName, email, phone, address, website, linkedin
  // For business cards/signatures
  jobTitle, company, department
  // Resume-specific
  professionalSummary, experience[], education[], skills[]
}
```

**Data Flow Example** (adding a document type):
1. Add type to `DocumentType` union in `lib/types.ts`
2. Add card to `app/page.tsx` homepage with icon and price
3. Add form validation in `app/form/page.tsx` if new fields needed
4. Add generation logic to `app/api/generate-document/route.ts` switch statement
5. Add pricing to `lib/pricing.ts` PRICING.individual object
6. Test complete flow: select → form → styles → checkout → generate

## Common Pitfalls

**State Management:**
- ❌ Don't pass formData through URL params (security risk)
- ✅ Always use localStorage for cross-page state
- ✅ Each page must validate previous step's data exists

**Pricing:**
- ❌ Don't hardcode prices in multiple files
- ✅ Single source of truth: `lib/pricing.ts`
- ✅ Backend always validates amount matches `calculatePrice(types)`

**AI Generation:**
- ❌ Don't assume Gemini respects generic prompts ("make it modern")
- ✅ Use explicit design tokens (exact colors, fonts, spacing)
- ✅ Apply STRICT_OUTPUT_CONSTRAINTS to every prompt

**Build & Deploy:**
- ❌ Don't trust successful builds without testing runtime
- ✅ Always test API endpoints with real keys before deploying
- ✅ Use test Stripe keys locally, live keys in production only

## Testing Workflow

**After ANY change, validate:**
```bash
npm run lint   # TypeScript errors
npm run build  # Production build succeeds
npm run dev    # Start and navigate through full workflow
```

**Critical user paths to manually test:**
1. Homepage → Select types → Navigate to form (types persisted?)
2. Form → Fill data → Save (localStorage written?)
3. Styles → Select 3 → See price update (calculation correct?)
4. Checkout → Payment UI loads (Stripe Elements render?)
5. Generate → See progress → Download files (sequential generation working?)

## Integration Patterns

**Stripe Payment Flow:**
```typescript
// Frontend: app/checkout/page.tsx
1. Load saved formData, types, styles from localStorage
2. Calculate amount: euroToCents(calculatePrice(types))
3. Create PaymentIntent via API with amount + metadata
4. Stripe Elements handles card input (PCI compliant)
5. On success → redirect to /generate with state intact

// Backend: app/api/create-payment-intent/route.ts
1. Receive amount, types, styles, formData
2. Validate amount === euroToCents(calculatePrice(types))
3. Create Stripe PaymentIntent with metadata
4. Return clientSecret to frontend
```

**Gemini AI Generation Flow:**
```typescript
// Frontend: app/generate/page.tsx
for each (type, style) combination:
  POST /api/generate-document { type, formData, style, variation: 1-3 }
  Update progress bar
  Store GeneratedFile in state

// Backend: app/api/generate-document/route.ts
1. Get style instructions (tokens) for requested style
2. Build prompt with STRICT_OUTPUT_CONSTRAINTS + tokens
3. Call Gemini API: generateText() with system + user prompts
4. Return HTML string (self-contained, inline CSS only)
```

**localStorage Contract:**
```typescript
// Written by: app/form/page.tsx
localStorage.setItem('formData', JSON.stringify(formData))

// Written by: app/styles/page.tsx  
localStorage.setItem('selectedStyles', JSON.stringify(styles))

// Read by: app/checkout/page.tsx, app/generate/page.tsx
const formData = JSON.parse(localStorage.getItem('formData'))
const styles = JSON.parse(localStorage.getItem('selectedStyles'))
```

## Troubleshooting

**Build succeeds but runtime fails:**
- API keys invalid → Check `.env.local` in `pro-boost/` directory
- Stripe errors → Verify using test keys (`sk_test_`, `pk_test_`)
- Gemini errors → Ensure billing enabled at https://makersuite.google.com

**State lost between pages:**
- Check localStorage in DevTools → Application tab
- Verify page isn't clearing state on mount
- Ensure navigation uses `router.push()` not hard refresh

**Generation produces identical styles:**
- Check `getResumeStyleTokens()` returns unique colors per style
- Verify prompt includes explicit design tokens
- Test with different `variation` parameter (1, 2, 3)

**Price mismatch errors:**
- Backend validates amount matches `calculatePrice(types)`
- Check frontend sends `euroToCents(price)` not raw EUR value
- Verify types array hasn't been modified between pages

## Documentation

**Complete guides in `/docs` and `/pro-boost/docs`:**
- `docs/SETUP.md` - Environment setup, API keys, local dev
- `docs/DEPLOYMENT-RAILWAY.md` - Production deployment guide
- `pro-boost/docs/00-INDEX.md` - Architecture overview
- `pro-boost/docs/01-08` - Feature-specific deep dives

## Performance

**Command Timings:**
- `npm install`: 90s first run, 10s cached
- `npm run build`: 30s (NEVER CANCEL - timeout 120s+)
- `npm run lint`: 3s (timeout 30s)
- `npm run dev`: 2s startup
- Generation per document: 3-8s (Gemini API latency)

**Timeout Settings Required:**
- Builds: 120+ seconds
- Installs: 180+ seconds
- All other commands: 30+ seconds

## Tech Stack
- **Next.js 15** with App Router, TypeScript 5
- **Google Gemini 2.0 Flash** for AI generation
- **Stripe** payment processing (EUR)
- **Tailwind + shadcn/ui** (30+ Radix UI components)
- **jsPDF** (resume PDF conversion)
- **React Hook Form** (form state) + **Zod** (validation)
- **i18next** (en/de localization)
- **next-themes** (dark/light mode)