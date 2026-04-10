# Pro Boost Best Practices

> **Claude**: Consult this file before making any changes to this project. Always read existing code first.

## General Principles

- **Use Context7 MCP for all external dependencies** — Before writing or modifying code that uses any library or framework, you MUST query Context7 MCP to fetch current, version-specific documentation. Never assume API behavior from training data.
- **Always read existing code before suggesting changes**
- Maintain consistency with existing patterns
- Avoid over-engineering - keep solutions simple
- Never create unnecessary files - prefer editing existing ones
- Don't add features beyond what's requested
- Security-first mindset (CSP headers, no OWASP vulnerabilities)
- TypeScript strict mode must be maintained

---

## Naming Conventions

### Files & Directories

| Type | Convention | Examples |
|------|------------|----------|
| Page files | kebab-case | `form-page.tsx`, `app-form-page.tsx` |
| Component files | PascalCase | `DocumentOption.tsx`, `ErrorBoundary.tsx` |
| API routes | kebab-case | `app/api/generate-document/route.ts` |

### Code Naming

| Type | Convention | Examples |
|------|------------|----------|
| Components | PascalCase | `Card`, `FormProvider`, `ThemeToggle` |
| Functions | camelCase | `calculatePrice`, `handleInputChange` |
| Variables | camelCase | `formData`, `selectedTypes` |
| Constants | UPPER_SNAKE_CASE | `PRICING`, `STRICT_OUTPUT_CONSTRAINTS` |
| Types/Interfaces | PascalCase | `DocumentType`, `StyleType`, `FormData` |
| Generic Types | PascalCase with T prefix | `TFieldValues`, `TName` |
| Hooks | camelCase with `use` prefix | `useMobile`, `useToast` |

---

## Code Style

### TypeScript Configuration

- **Strict mode**: Always enabled (`strict: true`)
- **Indentation**: 2 spaces
- **Quotes**: Double quotes (ESLint `next/core-web-vitals`)
- **Semicolons**: Required
- **Braces**: K&R style (opening brace on same line)

### Imports

```tsx
// Use @/ alias for project imports
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

// Type imports - use import type
import type React from "react"
import type { FormData } from "@/lib/types"

// Group: external libraries first, then internal
import { useState } from "react"
import { Button } from "@/components/ui/button"
```

---

## Project Structure

```
pro-boost/
├── app/                    # Next.js App Router
│   ├── api/               # API routes (serverless functions)
│   ├── locales/           # i18n translations (EN/DE)
│   ├── [page routes]/     # Client pages with loading.tsx
│   ├── layout.tsx         # Root layout with providers
│   ├── i18n.ts            # i18next configuration
│   └── globals.css        # Global styles
├── components/            # React components
│   ├── ui/               # Radix UI primitives (shadcn/ui style)
│   ├── error-boundary.tsx
│   ├── theme-toggle.tsx
│   └── cookie-consent.tsx
├── lib/                  # Shared utilities and types
│   ├── types.ts         # TypeScript interfaces and types
│   ├── pricing.ts       # Pricing logic and calculations
│   ├── utils.ts         # Utility functions (cn)
│   └── evaluate/        # Resume evaluation utilities
├── hooks/               # Custom React hooks
├── styles/              # Global style overrides
└── docs/               # Domain documentation
```

---

## React Patterns

### Component Types

```tsx
// Client Components - add directive at top
"use client"

import { useState } from "react"

export default function MyComponent() { ... }

// Server Components - default (no directive needed)
export default async function MyServerComponent() { ... }

// Loading States - create loading.tsx in page directory
// app/form-page/loading.tsx
export default function Loading() { ... }
```

### Component Pattern with Ref Forwarding

```tsx
"use client"

import type React from "react"
import { cn } from "@/lib/utils"

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("base-classes", className)} {...props} />
))
Card.displayName = "Card"
```

### State Management

```tsx
// Local UI state
const [isComplete, setIsComplete] = useState(false)

// URL search params for navigation flow
const searchParams = useSearchParams()
const selectedTypes = searchParams.getAll("types") as DocumentType[]

// localStorage for persistent form data
useEffect(() => {
  const savedData = localStorage.getItem('formData')
  if (savedData) setFormData(JSON.parse(savedData))
}, [])

// No global state library - React state only
```

---

## TypeScript Patterns

### Type Definitions

```typescript
// Union types for fixed values
type DocumentType = "resume"  // ONLY resume — no business-card, no email-signature
type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"

// Interfaces for API contracts
interface FormData {
  fullName: string
  email: string
  phone: string
  address: string
  experience: ExperienceEntry[]
}

// Async API response types
interface GenerateDocumentResponse {
  content: string
  type: DocumentType
  style: StyleType
  error?: string
}
```

### Generic Component Props

```typescript
interface ComponentProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "primary" | "secondary"
  size?: "sm" | "md" | "lg"
}
```

---

## API Route Patterns

### Standard API Route Structure

```typescript
// app/api/[action]/route.ts
import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  try {
    const { param1, param2 }: RequestType = await req.json()

    // Validation
    if (!param1) {
      return NextResponse.json(
        { error: "Missing required parameter" },
        { status: 400 }
      )
    }

    // Business logic
    const result = await doSomething(param1, param2)

    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
```

### API Conventions

- Use `NextRequest` and `NextResponse` from `next/server`
- Validate input before processing
- Return appropriate HTTP status codes
- Never expose stack traces in error responses
- Secure environment variables with `process.env`

---

## Loading States

### Async Operation Loading

Track loading state for async operations:

```tsx
const [loading, setLoading] = useState(false)
const [error, setError] = useState<string | null>(null)

const handleSubmit = async () => {
  setLoading(true)
  setError(null)

  try {
    await performAsyncOperation()
  } catch (err) {
    setError(err instanceof Error ? err.message : "An error occurred")
  } finally {
    setLoading(false)
  }
}

// Disable button during loading
<Button disabled={loading || !isValid}>
  {loading ? "Processing..." : "Submit"}
</Button>
```

### Progress Tracking

For multi-step or long-running operations:

```tsx
const [progress, setProgress] = useState(0)
const [currentStep, setCurrentStep] = useState("")

// Update progress during operation
setProgress(25)
setCurrentStep("Generating documents...")

setProgress(50)
setCurrentStep("Preparing downloads...")

setProgress(100)
setCurrentStep("Complete!")
```

### Loading Components

Create `loading.tsx` files in page directories for Next.js loading states:

```tsx
// app/form/loading.tsx
export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>
  )
}
```

### Skeleton Loading

For content that will load:

```tsx
{loading ? (
  <div className="animate-pulse">
    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
    <div className="h-4 bg-gray-200 rounded w-1/2" />
  </div>
) : (
  <div>{actualContent}</div>
)}
```

---

## API Error Handling

### Client-Side API Error Patterns

Handle API errors with proper type checking and fallbacks:

```tsx
// API error handling with fallback content
const generateDocument = async (request: GenerateDocumentRequest) => {
  try {
    const response = await fetch("/api/generate-document", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request)
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const data: GenerateDocumentResponse = await response.json()
    return data
  } catch (error) {
    console.error("API Error:", error)

    // Return fallback content for graceful degradation
    return getFallbackContent(request.type)
  }
}

// Fallback content pattern
const getFallbackContent = (type: DocumentType): string => {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Error - ${type}</title>
</head>
<body>
  <div class="error-container">
    <h2>Generation Error</h2>
    <p>Unable to generate ${type}. Please try again.</p>
  </div>
</body>
</html>`
}
```

### Server-Side API Error Responses

Return consistent error responses from API routes:

```typescript
// app/api/generate-document/route.ts
export async function POST(req: NextRequest) {
  try {
    const { type, formData, style } = await req.json()

    // Validate input
    if (!type || !formData) {
      return NextResponse.json(
        { error: "Missing required parameters", details: "type and formData are required" },
        { status: 400 }
      )
    }

    // Business logic
    const content = await generateContent(type, formData, style)

    return NextResponse.json({ content, type, style })
  } catch (error) {
    console.error("Generation error:", error)

    return NextResponse.json(
      {
        error: "Failed to generate document",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
```

### Error Recovery Strategies

| Scenario | Strategy |
|----------|----------|
| Network timeout | Retry with exponential backoff |
| 4xx errors | Show user-friendly error message |
| 5xx errors | Use fallback content, prompt retry |
| Parse errors | Log details, return safe default |

---

## Error Handling

### Error Boundary Pattern

```tsx
class ErrorBoundaryClass extends React.Component<Props, State> {
  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Error Boundary caught:", error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return <FallbackUI error={this.state.error} />
    }
    return this.props.children
  }
}
```

### Error Handling Strategies

| Type | Approach |
|------|----------|
| Client Errors | Form validation with field-specific errors |
| API Errors | HTTP status codes with error messages |
| Runtime Errors | Error boundaries with fallback UI |
| Logging | Console error logging for debugging |

---

## Form Handling

### Native Form State Management

The codebase uses native React state for form handling with manual validation:

```tsx
// Native form state management
const [formData, setFormData] = useState<FormData>({
  fullName: "",
  email: "",
  phone: "",
  // ... other fields
})

// Handle input changes
const handleInputChange = (
  field: keyof FormData,
  value: string | string[] | ExperienceEntry[] | EducationEntry[]
) => {
  setFormData((prev) => ({ ...prev, [field]: value }))
}

// Field-level validation with conditional rules
const validateField = (field: keyof FormData, value: string): string | null => {
  switch (field) {
    case "fullName":
      return value.trim().length < 2
        ? "Full name must be at least 2 characters"
        : null
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
        ? null
        : "Invalid email address"
    // ... other validations
  }
}

// Conditional validation based on document type
// Note: DocumentType is always "resume" — no business-card or email-signature
const needsResumeFields = selectedTypes.includes("resume")

// Save to localStorage on change
useEffect(() => {
  localStorage.setItem("formData", JSON.stringify(formData))
}, [formData])
```

### Form Input Pattern

```tsx
<input
  type="text"
  value={formData.fullName}
  onChange={(e) => handleInputChange("fullName", e.target.value)}
  className={cn(
    "w-full px-3 py-2 border rounded-md",
    errors.fullName && "border-red-500"
  )}
/>
{errors.fullName && (
  <p className="text-red-500 text-sm mt-1">{errors.fullName}</p>
)}
```

---

## UI Patterns (Radix UI + Tailwind)

### Component Styling Pattern

```tsx
import { cn } from "@/lib/utils"

const Component = ({ className, ...props }) => (
  <div
    className={cn(
      "rounded-lg border bg-card text-card-foreground shadow-sm",
      className
    )}
    {...props}
  />
)
```

### Tailwind Configuration

- **Dark Mode**: CSS variables via `hsl(var(--name))`
- **Utility Merging**: Always use `cn()` function for class merging
- **Responsive**: Mobile-first approach
- **Color Tokens**: Use semantic design system colors

---

## Conditional Rendering Patterns

### Type-Based UI Decisions

Conditional rendering based on selected document types (always "resume"):

```tsx
// All document handling is resume-only
const needsResumeFields = selectedTypes.includes("resume")

// Conditionally render sections
{needsResumeFields && (
  <Card>
    <h3>Work Experience</h3>
    {/* Resume-specific fields */}
  </Card>
)}
```

### Evaluation Context Rendering

Dynamic content based on user state (e.g., after resume evaluation):

```tsx
// Check for evaluation context in localStorage
const hasEvalContext = !!localStorage.getItem("evalContext")

// Show evaluation insights banner if user has evaluation results
{hasEvalContext && (
  <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg border border-green-200 dark:border-green-800">
    <p className="text-green-800 dark:text-green-200">
      Your evaluation insights are available for improved generation.
    </p>
  </div>
)}

// Pass evaluation context to generation
const evalContext = JSON.parse(localStorage.getItem("evalContext") || "{}")
```

### Progressive Disclosure

Show/hide UI based on user progress:

```tsx
const [showAdvanced, setShowAdvanced] = useState(false)

{showAdvanced && (
  <div className="advanced-options">
    {/* Advanced settings */}
  </div>
)}

<Button onClick={() => setShowAdvanced(!showAdvanced)}>
  {showAdvanced ? "Hide" : "Show"} Advanced Options
</Button>
```

---

## i18n Pattern

```typescript
// app/i18n.ts configuration
import i18n from '../i18n'

// Usage in components
const title = i18n.t('common:title')
```

---

## Theme Implementation

### Dark Mode with Hydration Safety

Prevent hydration mismatch when using theme toggle:

```tsx
"use client"

import { useTheme } from "next-themes"
import { useEffect, useState } from "react"

export function ThemeToggle() {
  const [mounted, setMounted] = useState(false)
  const { setTheme, resolvedTheme } = useTheme()

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null

  return (
    <button onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      {resolvedTheme === "dark" ? "Light" : "Dark"}
    </button>
  )
}
```

### CSS Variables for Dark Mode

Use semantic CSS variables for theme-aware styling:

```tsx
// Semantic color classes
className="bg-background text-foreground"
className="border-border"
className="bg-card text-card-foreground"

// Dark mode specific overrides
className="bg-gray-50 dark:bg-gray-900"
className="text-gray-900 dark:text-gray-100"
```

### Theme Provider Setup

```tsx
// app/layout.tsx
import { ThemeProvider } from "next-themes"

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
```

---

## Security & Configuration

### Security Headers (next.config.mjs)

- Strict-Transport-Security
- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- Referrer-Policy: strict-origin

### Environment Variables

```bash
TOGETHER_API_KEY=xxx                          # Together AI (NOT Google)
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
JWT_SECRET=your-random-secret-min-32-chars
```

---

## Business Logic Patterns

### 3-Step Credit-Based Workflow

The application follows a 3-step process: buy credits → evaluate resume → generate improved resume.

#### Step 1: Buy Credits
```tsx
// Home page: user selects a credit pack
// 4 packs: Trial (1cr/€2), Starter (3cr/€5.99), Standard (10cr/€17.99), Professional (25cr/€39.99)

// Checkout page: Stripe Elements payment
const { clientSecret } = await createPaymentIntent({
  amount: getPackPriceInCents(selectedPack),  // e.g., 599 for Starter
  currency: "eur",
  metadata: { packId: selectedPack.id }
})

// On success: POST /api/credits/confirm → mint JWT credit token
// JWT stored in __Host-credit-token HttpOnly cookie (HS256, 90-day expiry)
```

#### Step 2: Evaluate Resume
```tsx
// Evaluate page: upload PDF or paste resume text
const result = await fetch("/api/evaluate-resume", {
  method: "POST",
  body: JSON.stringify({ resumeText, style: selectedStyle }),
})

// API consumes 1 credit via useCredit():
// 1. Reads JWT from cookie
// 2. Validates balance (creditsUsed < creditsTotal)
// 3. Cross-checks Stripe for payment status
// 4. Increments creditsUsed, returns fresh JWT
// 5. Tracks JTI in KV store (24h TTL) to prevent replay

// Returns: 10 criteria scores (0-10 each), overall score (0-100 weighted), feedback
```

#### Step 3: Generate Improved Resume
```tsx
// Generate page: AI creates optimized resume based on evaluation feedback
const result = await fetch("/api/generate-document", {
  method: "POST",
  body: JSON.stringify({ formData, style, evaluationSummary }),
})

// No credit consumption for generation — credit was consumed during evaluation
// Returns: styled HTML resume
// Client converts to PDF via jsPDF for download
```

### Pricing Logic

- EUR currency only
- Credit pack pricing (not per-document): Trial €2 (1cr), Starter €5.99 (3cr), Standard €17.99 (10cr, 10% off), Professional €39.99 (25cr, 20% off)
- Amounts in cents (use `euroToCents` from `lib/pricing.ts`)
- Backend always validates amount matches `getPackPriceInCents(packId)`

### AI Generation Constraints

- **Output**: Pure HTML only with inline CSS
- **No external dependencies**: All styling must be inline
- **Strict output format**: Enforced via prompts + sanitize-html
- **Reasoning disabled**: Always pass `{ reasoning: { enabled: false } }` for Qwen structured output
- **Together AI SDK**: Use `together-ai` package, NOT `@ai-sdk/google` or Vercel AI SDK

---

## Critical Constraints

| Area | Constraint |
|------|-----------|
| TypeScript | Strict mode enabled, no `any` types |
| Build | Ignores TypeScript/ESLint errors (for speed) |
| AI Output | Pure HTML with inline CSS only |
| Security | CSP headers, no inline scripts |
| Accessibility | WCAG AA contrast requirements |

---

## Documentation Files

- **CLAUDE.md**: Main developer guidance
- **docs/00-INDEX.md**: Complete project overview
- **docs/01-08-*.md**: Domain-specific documentation

---

## Critical Reference Files

| File | Purpose |
|------|---------|
| `components/ui/card.tsx` | Component pattern with forwardRef |
| `lib/types.ts` | TypeScript interface patterns |
| `app/api/generate-document/route.ts` | API route pattern + error handling |
| `components/error-boundary.tsx` | Error boundary pattern |
| `app/evaluate/page.tsx` | Native form state management pattern |
| `app/page.tsx` | Query parameter handling for document selection |
| `components/theme-toggle.tsx` | Theme toggle with hydration safety |
| `hooks/use-mobile.ts` | Custom hook pattern (responsive detection) |
| `lib/utils.ts` | Utility functions (`cn()` for class merging) |
| `lib/pricing.ts` | Bundle pricing calculation patterns |
| `tsconfig.json` | TypeScript configuration |
| `next.config.mjs` | Security headers configuration |
