# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Pro Boost** is a Next.js 15 SaaS application that generates AI-powered professional documents (resumes, business cards, email signatures). It uses Google Gemini 2.5 Pro for document generation and Stripe for payment processing.

### Tech Stack
- **Framework**: Next.js 15.2.4 with App Router, TypeScript (strict mode)
- **AI**: `@ai-sdk/google` (Vercel AI SDK) with Gemini 2.5 Pro
- **Payment**: Stripe (EUR currency, amounts in cents)
- **UI**: Radix UI components + Tailwind CSS with `next-themes` for dark mode
- **i18n**: i18next (EN/DE locales in `app/locales/`)
- **Forms**: React Hook Form + Zod validation
- **Toasts**: Sonner

## Development Commands

```bash
npm run dev       # Start development server
npm run build     # Production build
npm start         # Run production server
npm run lint      # Run ESLint
```

**Note**: Build ignores TypeScript and ESLint errors (see `next.config.mjs`). Fix errors anyway for better DX.

## E2E Testing

### Test-Evaluation-Workflow Skill

The project includes a custom skill (`test-evaluation-workflow`) for end-to-end testing of the resume evaluation → generation workflow using Claude in Chrome browser automation.

**Usage:**
```
/test-evaluation-workflow
```

**What it tests:**
1. Resume evaluation form submission and payment (€3.99)
2. Evaluation results display (score, criteria, feedback)
3. "Generate for €4.24" upsell flow
4. Style selection (3 random styles)
5. Post-evaluation checkout with 15% discount
6. Document generation and download

**Test Card Details:**
- Card Number: 4242 4242 4242 4242
- Expiry: 04/36
- CVC: 234

**Location:** `.claude/skills/test-evaluation-workflow/SKILL.md`

## Architecture

### Core User Workflow (5-step linear process)
1. **Document Selection** (`app/page.tsx`) - Choose document types → Query params `?types=resume&types=business-card`
2. **Form Data Collection** (`app/form/page.tsx`) - Multi-step form with localStorage persistence
3. **Style Selection** (`app/styles/page.tsx`) - Choose up to 3 visual styles
4. **Checkout** (`app/checkout/page.tsx`) - Stripe payment via Elements
5. **Generation & Download** (`app/generate/page.tsx`) - AI generates and serves files

### Bonus Feature
- **Resume Evaluation** (`app/evaluate/page.tsx`) - Standalone resume analysis at €3.99

### State Management
- **Query parameters**: Document selection flow via `?types=` params
- **localStorage**: Form data and styles persist between steps
- **React state**: UI interactions only

### Key Directories
- `app/` - Next.js App Router (pages, API routes, layouts, i18n)
- `app/api/` - Server-side API endpoints (generate-document, create-payment-intent, evaluate-resume)
- `components/ui/` - Radix UI primitives (shadcn/ui style)
- `lib/` - Types, pricing logic, utilities
- `docs/` - Comprehensive feature documentation (8 domain documents)

## Critical Constraints

### AI Document Generation (`app/api/generate-document/route.ts`)

**STRICT OUTPUT REQUIREMENTS** - Generated documents must be:
- **Pure HTML only** - No markdown, no code fences, no explanations
- **Inline CSS only** - No `<style>` tags, no external stylesheets, no `<script>` tags
- **Self-contained** - No external fonts, images, or assets (use CSS shapes for visuals)
- **Web-safe fonts** - Arial, Helvetica, Times New Roman, Georgia only
- **HEX colors** - No color names, explicit hex values for WCAG AA contrast
- **Mobile-friendly** - Width 100%, readable on small screens

The AI response is cleaned server-side to strip:
- Markdown fences: `content.replace(/```html\n?/gi, "").replace(/```\n?/g, "")`
- Script/style tags: `/<script[\s\S]*?<\/script>/gi`, `/<style[\s\S]*?<\/style>/gi`

### Style System
Each style (modern, classic, creative, minimal, corporate, vibrant) has explicit design tokens defined in `getResumeStyleTokens()`:
- `fontStack`, `headerBg`, `headerText`, `text`, `accent`, `subtle`, `separator`, `cornerRadius`, `sectionTitleCase`

Styles must be visually distinct - do not output identical layouts across styles.

### Payment Processing
- **Currency**: EUR only
- **Amounts**: Always in cents (€5.00 = 500, €0.40 = 40)
- **Bundle pricing**: Automatic discount calculation in `lib/pricing.ts`
  - All 3 documents: €8.99 (save €3.98)
  - Resume + Business Card: €7.99 (save €1.99)
  - Business Card + Email Signature: €6.98 (save €1.00)

### Styling Patterns
- **Dark mode**: Use CSS variables via `hsl(var(--name))` format, not hardcoded colors
- **Utility merging**: Use `cn()` function from `lib/utils.ts` (clsx + twMerge)
- **Component refs**: Form components must forward refs for React Hook Form

### i18n Pattern
- Resources in `app/locales/{en,de}/common.json`
- Initialized once at startup in `app/i18n.ts`
- Use `useTranslation()` hook with namespace "common"

## Type System (`lib/types.ts`)

```typescript
// Document types
type DocumentType = "resume" | "business-card" | "email-signature"

// Style types (6 variants)
type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"

// Main form data structure
interface FormData {
  fullName, email, phone, address, website, linkedin,
  jobTitle, company, department,
  professionalSummary,
  experience: ExperienceEntry[],
  education: EducationEntry[],
  skills: string[]
}
```

## Common Development Tasks

### Adding a New Document Type
1. Add to `DocumentType` union in `lib/types.ts`
2. Create `DocumentOption` in `app/page.tsx` with icon, price, features
3. Add style instructions in `getStyleInstructions()` in `app/api/generate-document/route.ts`
4. Add form validation in `app/form/page.tsx` if new fields needed
5. Update pricing in `lib/pricing.ts`

### Modifying Document Styles
- Edit style tokens in `getResumeStyleTokens()` for resumes
- Edit prompts in `app/api/generate-document/route.ts` (color hex, font, layout description)
- Ensure STRICT_OUTPUT_CONSTRAINTS requirements are met

### Adding Languages
1. Create `app/locales/{lang}/common.json` with all translation keys
2. Add language to `resources` in `app/i18n.ts`
3. UI auto-updates via i18next

## Environment Variables

```bash
# Required
GOOGLE_GENERATIVE_AI_API_KEY=your_google_api_key
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

## Key Gotchas

1. **Stripe amounts in cents**: €5.00 = 500 (use `euroToCents()` from `lib/pricing.ts`)
2. **AI output cleaning**: Gemini may wrap HTML in markdown fences - always strip ` ```html ` and ````
3. **One-time generation**: Use `useRef` flag to prevent duplicate generation in React StrictMode
4. **Dark mode CSS**: Use `bg-background text-foreground` classes with CSS variables, not `bg-white dark:bg-gray-900`
5. **localStorage**: Must handle missing data gracefully on page load
6. **Query params**: Use `useSearchParams()` in client components, not URL object directly
7. **Form refs**: Components must forward refs: `forwardRef<HTMLInputElement, Props>(({...props}, ref) => ...)`

## Build Configuration

- **TypeScript**: Strict mode enabled, `ignoreBuildErrors: true` in next.config.mjs
- **ESLint**: `ignoreDuringBuilds: true` (fix errors anyway)
- **Images**: `unoptimized: true`
- **Security headers**: HSTS, CSP, X-Frame-Options, Referrer-Policy configured

## Context7 MCP — Required for Code Implementation

Before writing or modifying code that uses external libraries (Next.js, Stripe, Radix UI, Tailwind, React Hook Form, Zod, i18next, Sonner, etc.), you **MUST** use Context7 MCP to fetch current, version-specific documentation. This ensures API calls, configurations, and patterns are accurate and up-to-date. Never assume library behavior based on training data alone — always verify with Context7 first.

## Documentation

The project has extensive documentation in `docs/`:
- `00-INDEX.md` - Complete project overview
- `01-DOCUMENT-SELECTION.md` through `07-RESUME-EVALUATION.md` - Domain-specific docs
- `08-UI-UX-INFRASTRUCTURE.md` - Foundational systems

Refer to these for detailed implementation guidance on specific features.
