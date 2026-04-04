# Pro Boost - AI Copilot Instructions

## Project Overview
**Pro Boost** is a Next.js 15 SaaS application that generates AI-powered professional documents (resumes, business cards, email signatures) using Google's AI SDK. The app features a multi-step workflow: select documents → fill form → choose styles → process payment → download results.

## Architecture & Key Flows

### Tech Stack
- **Framework**: Next.js 15.2.4 with TypeScript (strict mode)
- **AI Integration**: `@ai-sdk/google` (Vercel AI SDK) + `@google/genai` for Gemini models
- **Payment**: Stripe (EUR currency, amount in cents)
- **UI**: Radix UI components + Tailwind CSS with next-themes (dark mode support)
- **i18n**: i18next (EN/DE locales in `app/locales/`)
- **Forms**: React Hook Form + Zod validation
- **Toast/Notifications**: Sonner

### Critical Data Flow
1. **Home Page** (`app/page.tsx`): Document selection → Query params with `?types=resume&types=business-card`
2. **Form Page** (`app/form/page.tsx`): Collects `FormData` from URL params, validates, stores multi-entry arrays (experience, education)
3. **Styles Page** (`app/styles/page.tsx`): User picks style (modern/classic/creative/minimal/corporate/vibrant)
4. **Generation** (`app/api/generate-document/route.ts`): AI generates HTML/PDF with strict output constraints
5. **Payment** (`app/api/create-payment-intent/route.ts`): Creates Stripe intent, metadata includes types/styles/customer info
6. **Checkout** (`app/checkout/page.tsx`): Stripe Elements integration, completes payment flow

## Project-Specific Patterns

### HTML Document Generation (Critical!)
- **Location**: `app/api/generate-document/route.ts`
- **Constraint**: Output MUST be pure HTML string with **inline CSS only** (no `<style>` or `<script>` tags)
- **AI Prompts**: Style-specific instructions define colors (hex), fonts (system-safe), and layout patterns
- **No External Assets**: All visuals via CSS—avatars are CSS shapes, no image tags
- **Web-safe Fonts**: Arial, Helvetica, Times New Roman, Georgia only (no Google Fonts)
- **Accessibility**: WCAG AA color contrast required; semantic HTML enforced

### Type Safety
- **Core Types** in `lib/types.ts`: `DocumentType` ("resume" | "business-card" | "email-signature"), `StyleType` (6 variants), `FormData` with nested arrays
- **API Contracts**: `GenerateDocumentRequest`/`GenerateDocumentResponse`, `PaymentIntentRequest`
- **Strict TypeScript**: `tsconfig.json` has `strict: true`, `noEmit: true`

### Error Handling
- **Error Boundary** (`components/error-boundary.tsx`): Class component wrapping root layout, catches React errors with fallback UI
- **API Errors**: Return `{ error: string, details?: string }` with appropriate HTTP status codes
- **Environment Validation**: Stripe key checked at runtime; missing config returns 500 with message

### URL-Based State Management
- Query params carry document types: `?types=resume&types=business-card`
- `useSearchParams()` in form page extracts selected types for validation
- Enables bookmarking/sharing partially completed workflows

### Styling & Theme
- **Tailwind**: CSS variables for colors (HSL format via `hsl(var(--primary))`)
- **Dark Mode**: `next-themes` with `ThemeProvider` (attribute: "class")
- **Utility**: `cn()` function in `lib/utils.ts` combines clsx + twMerge for Tailwind conflicts
- **All UI components**: Radix-based, prefixed with `@/components/ui/`

### i18n Pattern
- Namespaced resources: `app/locales/{en,de}/common.json`
- Initialized in `app/i18n.ts` once at startup
- Use `useTranslation()` hook in components with namespace "common"

## Build & Deployment

### Commands
- **Dev**: `npm run dev` (Next.js dev server)
- **Build**: `npm run build` (available as VS Code task)
- **Lint**: `npm run lint`
- **Start**: `npm start` (production server)

### Build Configuration
- **Ignores**: ESLint & TypeScript errors during build (see `next.config.mjs`)
- **Security Headers**: HSTS, CSP, X-Frame-Options via `next.config.headers()`
- **Images**: Unoptimized (no Next Image optimization needed)

## Environment Variables
- `STRIPE_SECRET_KEY`: Required for payment processing (checked at route level)
- `GOOGLE_GENAI_API_KEY` or `GROQ_API_KEY`: Required for AI generation (Vercel AI SDK config)

## Common Development Tasks

### Adding a New Document Type
1. Update `DocumentType` union in `lib/types.ts`
2. Add `DocumentOption` entry in `app/page.tsx` with icon & price
3. Add style instructions to `getStyleInstructions()` in `app/api/generate-document/route.ts`
4. Update form validation in `app/form/page.tsx` if new fields needed

### Modifying Document Styles
- Edit style prompts in `app/api/generate-document/route.ts` (color hex, font, layout description)
- Test by selecting style and reviewing generated HTML preview
- Ensure `STRICT_OUTPUT_CONSTRAINTS` requirements are met (no external assets)

### Adding Languages
1. Create `app/locales/{lang}/common.json` with all keys
2. Add language to `resources` in `app/i18n.ts`
3. UI auto-updates via i18next (namespace: "common")

## Context7 MCP — Required for Code Implementation

Before writing or modifying code that uses external libraries (Next.js, Stripe, Radix UI, Tailwind, React Hook Form, Zod, i18next, etc.), you **MUST** use Context7 MCP to fetch current, version-specific documentation. Never assume library behavior from training data — always verify with Context7 first.

## File Organization
- **`app/`**: Routes, API endpoints, layouts, locales
- **`components/ui/`**: Radix-based UI primitives (generated/maintained structure)
- **`components/`**: Custom components (error boundary, theme switcher, workflow progress)
- **`lib/`**: Types, utilities (`cn()` function)
- **`public/`**: Static assets (SVGs, placeholder images)
- **Config**: Tailwind, TypeScript, Next.js, PostCSS, i18n at root

## Key Gotchas
1. **Stripe Currency**: Amounts are in EUR and stored as cents (€5 = 500)
2. **AI Output**: Gemini may include markdown fences—the route handler expects **raw HTML only**
3. **Dark Mode**: Components must use CSS variables, not hardcoded colors
4. **ESLint/TS Errors**: Ignored during build—fix them anyway for DX, don't rely on ignores
5. **Form Arrays**: Experience/education are dynamic, validation must handle empty/missing entries
6. **URL Params**: Always use `useSearchParams()` in client components, not URL object directly
