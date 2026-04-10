# Domain 1: Credit Pack Selection

## Overview

The home page (`/`) is the entry point for Pro Boost. It presents credit packs for purchase, explains the 3-step workflow, and routes users toward buying credits or evaluating their resume. This is not a document type selector — the app only handles resumes.

## Files Involved

- **`app/page.tsx`**: Home page — hero section, credit packs, how-it-works, CTA
- **`lib/pricing.ts`**: `CREDIT_PACKS` array, pricing constants, helper functions
- **`lib/types.ts`**: Type definitions

## Key Concepts

### Document Type

The app handles exactly one document type:

```typescript
type DocumentType = "resume"
type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"
```

There are no business cards or email signatures. Every operation in the app is resume-specific.

### Credit Packs

Users buy credits, not documents. One credit pays for one resume evaluation + generation cycle.

| Pack | Credits | Price | Savings | Per-Credit |
|---|---|---|---|---|
| **Trial** | 1 | €2.00 | 0% | €2.00 |
| **Starter** | 3 | €5.99 | 0% | €2.00 |
| **Standard** | 10 | €17.99 | 10% | €1.80 |
| **Professional** | 25 | €39.99 | 20% | €1.60 |

The **Standard** pack carries a "Most Popular" badge on the home page.

### Credit Pack Definition

Packs are defined in `lib/pricing.ts` as a `CREDIT_PACKS` object:

```typescript
interface CreditPack {
  id: string
  credits: number
  price: number              // In EUR (not cents)
  label: string
  description: string
  savingsPercent: number     // Percentage (0-100)
}

export const CREDIT_PACKS = {
  trial:       { id: "trial",       credits: 1,  price: 2.00,  label: "Trial",       description: "...", savingsPercent: 0 },
  starter:     { id: "starter",     credits: 3,  price: 5.99,  label: "Starter",     description: "...", savingsPercent: 0 },
  standard:    { id: "standard",    credits: 10, price: 17.99, label: "Standard",    description: "...", savingsPercent: 10 },
  professional:{ id: "professional",credits: 25, price: 39.99, label: "Professional", description: "...", savingsPercent: 20 },
} as const
```

### Credit Token

After payment, a JWT credit token is minted and stored as an `HttpOnly` cookie (`__Host-credit-token`). The payload:

```typescript
interface CreditPayload {
  purchaseId: string
  email: string
  packId: string
  creditsTotal: number
  creditsUsed: number
}
```

- **Algorithm**: HS256
- **Expiry**: 90 days
- **Storage**: `HttpOnly` cookie, `Secure`, `SameSite=Strict`
- **JTI tracking**: KV store with 24-hour TTL prevents replay

## Data Flow

### Purchase Flow

```
User selects pack on home page
  → /checkout?pack=ID
  → Name + email + card + CAPTCHA
  → POST /api/create-payment-intent { packId, email, fullName }
  → Stripe confirms payment
  → POST /api/credits/confirm { paymentIntentId }
  → 3-phase atomic credit claim
  → JWT minted → HttpOnly cookie set
  → { creditToken, balance }
```

### Home Page Navigation

The home page provides two primary CTAs:

1. **Buy Credits** — Each pack card has a "Buy" button → `/checkout?pack=ID`
2. **Evaluate My Resume** — CTA button → `/evaluate`

### Access Gate

If a user navigates to `/evaluate` without credits, the page shows an access gate with:
- A "Buy Credits" button linking back to the home page
- A credit recovery option

## UI Components

### Hero Section
- Title: "AI Resume Optimizer"
- Subtitle describing the credit-based model
- "Evaluate My Resume" CTA button

### How It Works Section
Three-step explanation:
1. **Buy Credits** — Choose a credit pack and pay securely
2. **Evaluate Resume** — Upload your resume for AI analysis
3. **Generate Resume** — Get an optimized, styled PDF

### Credit Pack Cards
- 4 cards in a responsive grid
- Each shows: pack name, credit count, price, per-credit cost, savings badge
- "Most Popular" badge on Standard pack
- Buy button → `/checkout?pack=<packId>`

### Header
- `CreditBalance` component shows remaining credits
- `ThemeToggle` for dark/light mode

### Footer
- `CreditRecovery` toggle for recovering lost credits

## Credit Recovery

Users who lose their cookie can recover credits:

```
POST /api/credits/recover { email, paymentIntentId }
  → Looks up Stripe payment intent metadata
  → Re-mints JWT from stored metadata
  → Sets new HttpOnly cookie
```

## Common Tasks

### Changing Pack Pricing

Edit `CREDIT_PACKS` in `lib/pricing.ts`:

```typescript
export const CREDIT_PACKS = {
  trial:        { id: "trial",        credits: 1,  price: 2.00,  label: "Trial",       description: "...", savingsPercent: 0 },
  starter:      { id: "starter",      credits: 3,  price: 5.99,  label: "Starter",     description: "...", savingsPercent: 0 },
  standard:     { id: "standard",     credits: 10, price: 17.99, label: "Standard",    description: "...", savingsPercent: 10 },
  professional: { id: "professional", credits: 25, price: 39.99, label: "Professional", description: "...", savingsPercent: 20 },
} as const
```

All prices are in EUR (€2.00, €5.99, etc.). Stripe amounts use `euroToCents()` from `lib/pricing.ts` to convert to cents.

### Adding a New Credit Pack

1. Add entry to `CREDIT_PACKS` array in `lib/pricing.ts`
2. The home page (`app/page.tsx`) renders packs dynamically — no UI changes needed
3. Update Stripe product/price configuration if needed

### Modifying the "Most Popular" Badge

The Standard pack's popularity is handled in the UI code, not in the pricing data. Check `app/page.tsx` for badge logic.

## Testing Checklist

- [ ] All 4 credit packs display with correct prices and credit counts
- [ ] "Most Popular" badge appears on Standard pack only
- [ ] Buy buttons navigate to `/checkout?pack=<id>` with correct pack ID
- [ ] "Evaluate My Resume" CTA navigates to `/evaluate`
- [ ] Credit balance displays correctly in header when credits exist
- [ ] Credit recovery toggle is accessible at bottom
- [ ] Dark mode renders correctly across all sections
- [ ] Responsive layout works on mobile

---

*Last Updated: April 2026*
