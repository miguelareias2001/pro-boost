# Domain 8: UI/UX Infrastructure

## Overview

The UI/UX infrastructure layer provides the foundational systems that all pages build upon: theme switching, error handling, workflow progress, credit display, cookie consent, and legal page layouts.

## Key Files

| File | Purpose |
|------|---------|
| `app/layout.tsx` | Root layout — providers, footer, cookie consent |
| `app/globals.css` | CSS variables for light/dark themes |
| `components/theme-toggle.tsx` | Sun/Moon toggle button (39 lines) |
| `components/theme-switcher.tsx` | Dropdown (Light/Dark/System) (52 lines) |
| `components/error-boundary.tsx` | Global React error boundary (104 lines) |
| `components/workflow-progress.tsx` | Step indicator for workflow pages (92 lines) |
| `components/credit-balance.tsx` | Credit count popover in header (87 lines) |
| `components/credit-recovery.tsx` | Email + PaymentIntentId recovery form (159 lines) |
| `components/cookie-consent.tsx` | Custom GDPR consent banner (139 lines) |
| `components/evaluate/ScoreOverview.tsx` | Animated circular score display (288 lines) |
| `components/evaluate/RadarChart.tsx` | recharts radar visualization (102 lines) |
| `components/legal/LegalPageLayout.tsx` | Shared layout for legal pages (60 lines) |
| `components/sections/hero.tsx` | Empty/dead file (not in use) |
| `lib/utils.ts` | `cn()` utility (clsx + twMerge) |

## Layout Structure (`app/layout.tsx`)

```tsx
<html lang="en" suppressHydrationWarning>
  <body>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <ErrorBoundary>
        <WorkflowProgress />
        {children}
        <footer>
          <a href="/privacy-policy">Privacy</a>
          <a href="/cookies">Cookies</a>
          <a href="/terms">Terms</a>
          <a href="/imprint">Imprint</a>
          <a href="/data-processing-addendum">DPA</a>
          <p>© {year} {COMPANY.brandName}. All rights reserved.</p>
        </footer>
        <CookieConsentBanner />
      </ErrorBoundary>
    </ThemeProvider>
  </body>
</html>
```

### Nesting Order

```
ThemeProvider (next-themes)
  → ErrorBoundary
    → WorkflowProgress (conditional, only on workflow pages)
    → {children} (page content)
    → <footer> (legal links)
    → CookieConsentBanner
```

### Page Title

```
"Pro Boost - AI Resume Optimizer"
```

## Theme System

### Configuration

- **Library**: `next-themes`
- **Attribute**: `"class"` (adds/removes `dark` class on `<html>`)
- **Default theme**: `"system"` (matches OS preference)
- **System detection**: enabled
- **Transition suppression**: `disableTransitionOnChange` (prevents flash)

### CSS Variables (`app/globals.css`)

#### Light Theme (`:root`)

```css
--background: 0 0% 100%;
--foreground: 0 0% 3.9%;
--card: 0 0% 100%;
--card-foreground: 0 0% 3.9%;
--popover: 0 0% 100%;
--popover-foreground: 0 0% 3.9%;
--primary: 0 0% 9%;
--primary-foreground: 0 0% 98%;
--secondary: 0 0% 96.1%;
--secondary-foreground: 0 0% 9%;
--muted: 0 0% 96.1%;
--muted-foreground: 0 0% 45.1%;
--accent: 0 0% 96.1%;
--accent-foreground: 0 0% 9%;
--destructive: 0 84.2% 60.2%;
--destructive-foreground: 0 0% 98%;
--border: 0 0% 89.8%;
--input: 0 0% 89.8%;
--ring: 0 0% 3.9%;
--radius: 0.5rem;
--chart-1: 12 76% 61%;
--chart-2: 173 58% 39%;
--chart-3: 197 37% 24%;
--chart-4: 43 74% 66%;
--chart-5: 27 87% 67%;
```

#### Dark Theme (`.dark`)

```css
--background: 0 0% 3.9%;
--foreground: 0 0% 98%;
--card: 0 0% 3.9%;
--card-foreground: 0 0% 98%;
--popover: 0 0% 3.9%;
--popover-foreground: 0 0% 98%;
--primary: 0 0% 98%;
--primary-foreground: 0 0% 9%;
--secondary: 0 0% 14.9%;
--secondary-foreground: 0 0% 98%;
--muted: 0 0% 14.9%;
--muted-foreground: 0 0% 63.9%;
--accent: 0 0% 14.9%;
--accent-foreground: 0 0% 98%;
--destructive: 0 62.8% 30.6%;
--destructive-foreground: 0 0% 98%;
--border: 0 0% 14.9%;
--input: 0 0% 14.9%;
--ring: 0 0% 83.1%;
--chart-1: 220 70% 50%;
--chart-2: 160 60% 45%;
--chart-3: 30 80% 55%;
--chart-4: 280 65% 60%;
--chart-5: 340 75% 55%;
```

All values are in HSL format (hue, saturation%, lightness%). Applied via Tailwind as `hsl(var(--name))`.

### Usage Pattern

```tsx
<div className="bg-background text-foreground">
  <button className="bg-primary text-primary-foreground">Click</button>
  <span className="text-muted-foreground">Secondary text</span>
</div>
```

## ThemeToggle Component

**File**: `components/theme-toggle.tsx` (39 lines)

Simple Sun/Moon toggle using `resolvedTheme`:

```tsx
const { setTheme, resolvedTheme } = useTheme()
const toggleTheme = () => setTheme(resolvedTheme === "light" ? "dark" : "light")
```

- Shows `Moon` icon when light, `Sun` icon when dark
- Uses `mounted` state to prevent hydration mismatch
- Renders disabled placeholder button during SSR

## ThemeSwitcher Component

**File**: `components/theme-switcher.tsx` (52 lines)

Dropdown menu with three options:

| Option | Icon | Value |
|--------|------|-------|
| Light | `Sun` | `"light"` |
| Dark | `Moon` | `"dark"` |
| System | `Monitor` | `"system"` |

Uses Radix `DropdownMenu`. Shows the icon matching the current theme as the trigger button.

## Error Boundary

**File**: `components/error-boundary.tsx` (104 lines)

### Fallback UI

- **"Something went wrong"** heading with `AlertCircle` icon
- Descriptive error message
- **"Try Again"** button (resets error state)
- **"Go Home"** button (navigates to `/`)
- **Collapsible "Technical Details"** section (`<details>` element) showing `error.message`

### Implementation

Class component (`ErrorBoundaryClass`) wrapping a functional wrapper (`ErrorBoundary`):
- `getDerivedStateFromError` captures the error
- `componentDidCatch` logs to console
- Supports custom `fallback` prop for page-specific error UIs

### Limitations

- Only catches render errors, not event handler errors
- Does not catch async errors (use try/catch)
- Does not catch SSR errors

## Workflow Progress

**File**: `components/workflow-progress.tsx` (92 lines)

### Steps

| # | ID | Title | Path |
|---|-----|-------|------|
| 1 | `buy` | Buy Credits | `/`, `/pricing`, `/checkout` |
| 2 | `evaluate` | Evaluate Resume | `/evaluate` |
| 3 | `generate` | Generate Resume | `/generate` |

### Visibility

Only renders on these paths: `/`, `/checkout`, `/evaluate`, `/generate`, `/pricing`. Returns `null` on all other paths (e.g., legal pages).

### Visual States

Each step circle shows:
- **Completed**: Green circle with `CheckCircle` icon
- **Active**: Blue filled circle with step number
- **Upcoming**: Gray bordered circle with step number

Connector lines between steps: green for completed, gray for upcoming.

## Credit Balance Component

**File**: `components/credit-balance.tsx` (87 lines)

### Display

- Pill-shaped button in page header (blue-to-purple gradient)
- Shows remaining credit count (e.g., "3 credits")
- Uses `Popover` from Radix UI

### Popover Content

| Field | Description |
|-------|-------------|
| Total purchased | Credits in the pack |
| Used | Credits consumed |
| Remaining | Total minus used (highlighted blue) |

When remaining is 0, shows an amber warning message.

### Data Source

Fetches from `GET /api/credits/balance` on mount. Cookie-based auth (no explicit token needed).

## Credit Recovery Component

**File**: `components/credit-recovery.tsx` (159 lines)

### Form Fields

| Field | ID | Placeholder |
|-------|----|-------------|
| Email | `recovery-email` | `your@email.com` |
| Payment ID | `recovery-pi-id` | `pi_xxxxxxxxxxxxx` |

### Recovery Flow

```
User enters email + PaymentIntentId
    ↓
POST /api/credits/recover
    ↓
Success: Shows green "Credits Recovered!" card
    - Total, Used, Available counts
    - "Recovered from pending state" badge if applicable
    - "Start Evaluating" button → /evaluate
    ↓
Error: Shows destructive Alert with error message
```

The recovered JWT is stored as an HttpOnly cookie by the server — no client-side token management needed.

## Cookie Consent Banner

**File**: `components/cookie-consent.tsx` (139 lines)

**This is a custom implementation** — it does NOT use the `react-cookie-consent` library.

### Cookie Name

`proBoostConsentV2`

### Storage

- Cookie, not localStorage
- Max-Age: 180 days
- SameSite: `Lax`
- Value: JSON `{ acknowledged: true, timestamp: number, version: 2 }`

### Behavior

- **Shows only when no consent cookie exists**
- **Can be reopened** via `openConsentModal()` (dispatches `'open-consent-banner'` custom event)
- Footer cookie link triggers `openConsentModal()` for users who want to review
- Single "Accept & Continue" button
- Does not block page interaction — purely informational

### Content

Explains that Pro Boost uses only essential cookies (required for site function + Stripe payment processing), with links to Cookie Policy and Privacy Policy.

### Exports

| Function | Purpose |
|----------|---------|
| `getCurrentConsent()` | Check if user has acknowledged |
| `openConsentModal()` | Programmatically reopen the banner |

## Evaluation Components

### ScoreOverview (288 lines)

**File**: `components/evaluate/ScoreOverview.tsx`

- **Animated circular score**: Count-up animation from 0 to `overallScore` over 1.5 seconds (30 steps)
- **ATS score badge**: Separate ATS compatibility display
- **Role alignment**: Shown when job description was provided
- **Readiness level badge**: Color-coded by level
- **Icons**: `TrendingUp`, `Shield`, `Target`

### RadarChart (102 lines)

**File**: `components/evaluate/RadarChart.tsx`

- Uses `recharts` library (`Radar`, `RadarChart`, `PolarGrid`, `PolarAngleAxis`, `PolarRadiusAxis`)
- Shows two radar series: actual scores vs ideal/benchmark scores
- Wrapped in `ChartContainer` with `ChartTooltip` from shadcn/ui chart components
- Criteria IDs displayed on the polar angle axis

### Ideal Benchmark Scores

| Criterion | Ideal |
|-----------|-------|
| `format_readability` | 9 |
| `structure_sections` | 9 |
| `achievement_impact` | 8 |
| `quantification_metrics` | 8 |
| `skills_relevance` | 9 |
| `tailoring` | 8 |
| `ats_optimization` | 9 |
| `clarity_conciseness` | 8.5 |
| `consistency_grammar` | 9.0 |
| `professional_brand` | 8.0 |

## Legal Page Layout

**File**: `components/legal/LegalPageLayout.tsx` (60 lines)

### Props

| Prop | Type | Description |
|------|------|-------------|
| `title` | string | Page heading |
| `description` | string? | Subheading |
| `lastUpdated` | string? | Date string |
| `children` | ReactNode | Page content |
| `navLinks` | array? | Override default legal nav links |

### Default Navigation Links

Privacy Policy, Terms, Cookies, Imprint

### Layout

- Full-page gradient background (light: blue→indigo→purple, dark: gray tones)
- `ThemeToggle` in top-right corner
- Max-width `4xl` container
- Header with title, description, date, and nav links
- Content area as `space-y-6`

### Usage

```tsx
<LegalPageLayout title="Privacy Policy" lastUpdated="2026-01-01">
  <div>Privacy content here...</div>
</LegalPageLayout>
```

## Footer

Rendered in `app/layout.tsx`:

```tsx
<footer className="border-t mt-12 py-8 text-center text-xs text-muted-foreground space-y-3">
  <div className="flex flex-wrap gap-4 justify-center">
    <a href="/privacy-policy">Privacy</a>
    <a href="/cookies">Cookies</a>
    <a href="/terms">Terms</a>
    <a href="/imprint">Imprint</a>
    <a href="/data-processing-addendum">DPA</a>
  </div>
  <p>© {year} {COMPANY.brandName}. All rights reserved.</p>
</footer>
```

Uses `COMPANY.brandName` from `lib/legal-constants`.

## Utility: cn()

```typescript
import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

- `clsx`: Conditional class names (falsy values ignored)
- `twMerge`: Resolves Tailwind conflicts (last class wins)

## Undocumented Components

### `components/sections/hero.tsx`

This file exists but is **empty/dead** — not imported anywhere. Should be removed or repurposed.

## Important Patterns

### Client Component Declaration

All interactive components start with `"use client"` as the first line. Required for:
- `useTheme()` (next-themes)
- `useState`, `useEffect` (React hooks)
- `usePathname()` (Next.js navigation)
- Event handlers

### Hydration Safety

- `<html suppressHydrationWarning>` prevents theme mismatch warnings
- `mounted` state pattern in theme components:

```tsx
const [mounted, setMounted] = useState(false)
useEffect(() => setMounted(true), [])
if (!mounted) return <Button disabled>...</Button>
```

### Ref Forwarding

Form components use `forwardRef` for React Hook Form integration:

```tsx
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ ...props }, ref) => <input ref={ref} {...props} />
)
```

## Important Gotchas

- **Cookie consent is custom** — do not install `react-cookie-consent`; the banner is fully custom with `proBoostConsentV2` cookie
- **No CSP header** — despite previous docs claiming Content-Security-Policy, the app only sets: HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, X-DNS-Prefetch-Control
- **Workflow progress only shows on 5 paths** — `/evaluate` and other pages return `null`
- **Theme toggle uses `resolvedTheme`**, not `theme` — this ensures the icon matches the actual rendered theme even when set to "system"
