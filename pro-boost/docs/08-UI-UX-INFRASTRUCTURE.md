# Domain 8: UI/UX Infrastructure

## Overview
The UI/UX Infrastructure provides the foundational components and systems that all other domains build upon. This includes theming, error handling, form components, and navigation patterns that maintain consistency across the application.

## Files Involved
- **`components/error-boundary.tsx`**: Global error catching
- **`components/workflow-progress.tsx`**: Step indicator component
- **`components/theme-provider.tsx`**: Theme wrapper
- **`components/theme-toggle.tsx`**: Theme switcher
- **`components/cookie-consent.tsx`**: Cookie banner
- **`components/ui/`**: Radix UI component library
- **`app/layout.tsx`**: Root layout with providers
- **`app/globals.css`**: Global styles and CSS variables
- **`tailwind.config.ts`**: Tailwind configuration
- **`lib/utils.ts`**: Utility functions

## Theme System

### Architecture
```
next-themes (ThemeProvider)
    ↓
[system | light | dark]
    ↓
HTML class: [dark | (empty)]
    ↓
CSS Variables (HSL)
    ↓
Tailwind Classes
```

### CSS Variables (HSL Format)
```css
/* Light theme */
:root {
  --background: 0 0% 100%;           /* White */
  --foreground: 0 0% 3.6%;           /* Near black */
  --primary: 0 0% 3.6%;              /* Blue */
  --primary-foreground: 0 0% 100%;   /* White */
  --secondary: 0 0% 96.1%;           /* Light gray */
  --secondary-foreground: 0 0% 3.6%; /* Dark */
  --muted: 0 0% 89.8%;               /* Gray */
  --muted-foreground: 0 0% 39.2%;    /* Gray text */
  --accent: 0 0% 3.6%;               /* Brand color */
  --accent-foreground: 0 0% 100%;    /* White */
  --destructive: 0 84.2% 60.2%;      /* Red */
  --destructive-foreground: 0 0% 100%;
  --border: 0 0% 89.8%;              /* Light border */
  --input: 0 0% 89.8%;               /* Input background */
  --ring: 0 0% 3.6%;                 /* Focus ring */
}

/* Dark theme */
.dark {
  --background: 0 0% 3.6%;           /* Very dark */
  --foreground: 0 0% 98%;            /* Near white */
  --primary: 0 0% 98%;               /* Light */
  /* ... rest of dark colors */
}
```

### Why HSL?
- **Perceptually uniform**: Easier to adjust brightness/saturation
- **Accessible**: Better for color blindness adjustments
- **Flexible**: CSS can manipulate values dynamically
- **Standard**: Radix UI and Shadcn use HSL

### Applying Theme Colors
```typescript
// In component
<div className="bg-background text-foreground">
  <button className="bg-primary text-primary-foreground">
    Click me
  </button>
</div>

// In Tailwind config
colors: {
  background: 'hsl(var(--background))',
  foreground: 'hsl(var(--foreground))',
  // ...
}
```

## Theme Provider Setup

### Root Layout Configuration
```tsx
// app/layout.tsx
export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider 
          attribute="class"           // Use class attribute
          defaultTheme="system"       // Match system preference
          enableSystem               // Listen to system
          disableTransitionOnChange  // No flashing
        >
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  )
}
```

### Theme Provider Component
```tsx
// components/theme-provider.tsx
'use client'

import { ThemeProvider as NextThemesProvider } from 'next-themes'

export function ThemeProvider({ children, ...props }) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>
}
```

**Why wrapper component?**
- Separates client/server concerns
- Reusable across layouts
- Easier to swap themes later

## Theme Toggle

### Theme Toggle Component
```tsx
// components/theme-toggle.tsx
"use client"

import { useTheme } from "next-themes"
import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
    >
      <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="h-4 w-4 absolute rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
    </Button>
  )
}
```

**Animation Details**:
- Sun: Rotates out (-90°), scales down (0)
- Moon: Rotates in (0°), scales up (100%)
- Smooth transition between states

### Placement
```tsx
// In home page
<div className="absolute top-4 right-4">
  <ThemeToggle />
</div>
```

## Error Boundary

### Purpose
Catches React errors and prevents full page crash. Shows fallback UI.

### Implementation
```tsx
// components/error-boundary.tsx
class ErrorBoundaryClass extends React.Component<Props, State> {
  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Error Boundary caught:", error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return <DefaultErrorFallback error={this.state.error} retry={this.retry} />
    }
    return this.props.children
  }
}
```

### Fallback UI
```tsx
function DefaultErrorFallback({ error, retry }) {
  return (
    <Card className="m-4 border-destructive">
      <CardHeader>
        <CardTitle className="text-destructive">Something went wrong</CardTitle>
      </CardHeader>
      <CardContent>
        <p>{error?.message}</p>
        <Button onClick={retry} className="mt-4">
          Try Again
        </Button>
      </CardContent>
    </Card>
  )
}
```

### Limitations
- Only catches render errors, not event handlers
- Won't catch async errors (use try/catch in async)
- Won't catch SSR errors (separate handling)

### Usage
```tsx
// Wraps entire app in layout.tsx
<ErrorBoundary>
  <WorkflowProgress />
  {children}
</ErrorBoundary>
```

## Workflow Progress Component

### Purpose
Visual indicator of current step in multi-step workflow.

### Step Definition
```typescript
interface WorkflowStep {
  id: string
  title: string
  path: string
}

const workflowSteps: WorkflowStep[] = [
  { id: "select", title: "Select Documents", path: "/" },
  { id: "form", title: "Fill Information", path: "/form" },
  { id: "styles", title: "Choose Styles", path: "/styles" },
  { id: "checkout", title: "Payment", path: "/checkout" },
  { id: "generate", title: "Generate & Download", path: "/generate" },
]
```

### Visual States
Each step can be:
- **Completed** (✓ green)
- **Active** (● blue)
- **Upcoming** (○ gray)

### Implementation
```tsx
export default function WorkflowProgress() {
  const pathname = usePathname()
  const currentStepIndex = workflowSteps.findIndex(
    step => pathname === step.path || pathname.startsWith(step.path + "?")
  )

  if (currentStepIndex === -1) return null

  return (
    <div className="flex items-center justify-between">
      {workflowSteps.map((step, index) => {
        const isActive = index === currentStepIndex
        const isCompleted = index < currentStepIndex

        return (
          <div key={step.id}>
            {/* Step circle */}
            <div className={`rounded-full w-8 h-8 flex items-center justify-center
              ${isActive ? "bg-blue-600 text-white" : ""}
              ${isCompleted ? "bg-green-600 text-white" : ""}
              ${!isActive && !isCompleted ? "border-2 border-gray-300" : ""}
            `}>
              {isCompleted ? <CheckCircle /> : index + 1}
            </div>
            
            {/* Step label */}
            <p className={`text-sm mt-2 
              ${isActive ? "text-blue-600 font-medium" : ""}
              ${isCompleted ? "text-green-600" : ""}
            `}>
              {step.title}
            </p>
            
            {/* Connector line */}
            {index < workflowSteps.length - 1 && (
              <div className={`h-0.5 flex-1 mx-4
                ${index < currentStepIndex ? "bg-green-600" : "bg-gray-200"}
              `} />
            )}
          </div>
        )
      })}
    </div>
  )
}
```

### Responsive Design
```typescript
// On mobile: Stack vertically or show fewer steps
// On desktop: Horizontal progress bar
<div className="grid auto-cols-fr">
  {/* Mobile: vertical layout */}
</div>
```

## Form Components (Radix UI)

### Component Library Structure
```
components/ui/
├── button.tsx          # Customized button
├── input.tsx           # Text input field
├── label.tsx           # Form label
├── textarea.tsx        # Multi-line text
├── checkbox.tsx        # Checkbox input
├── select.tsx          # Dropdown
├── card.tsx            # Container
├── form.tsx            # React Hook Form integration
├── alert.tsx           # Alert/notification
└── ...
```

### Pattern: Form Component from Radix
Each UI component:
1. Imports from `@radix-ui/*`
2. Applies Tailwind styling
3. Forwards refs
4. Exports as React component

Example (Button):
```tsx
// components/ui/button.tsx
const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md font-medium",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "border border-input bg-background hover:bg-accent",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3",
        lg: "h-11 px-8",
      },
    },
  }
)

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "default", size = "default", ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }))}
      {...props}
    />
  )
)
```

### Using Form Components
```tsx
// In pages
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

<div>
  <Label htmlFor="email">Email</Label>
  <Input 
    id="email" 
    type="email" 
    placeholder="Enter email"
    value={email}
    onChange={(e) => setEmail(e.target.value)}
  />
</div>
```

### CVA (Class Variance Authority)
Used for component variants:
```typescript
const variants = cva(
  "base-classes",           // Always applied
  {
    variants: {
      variant: {
        primary: "bg-blue-600",
        secondary: "bg-gray-600",
      },
      size: {
        sm: "px-2 py-1",
        lg: "px-4 py-2",
      },
    },
  }
)

// Usage
className={variants({ variant: "primary", size: "lg" })}
```

## Utility Functions

### cn() Function
```typescript
// lib/utils.ts
import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

**Why twMerge + clsx?**
- **clsx**: Conditional class names (false values ignored)
- **twMerge**: Resolves Tailwind conflicts (last class wins)

**Example**:
```typescript
cn(
  "px-4 py-2",
  condition && "bg-red-600",    // Only if condition true
  "px-6"                         // Overrides earlier px-4
)
// Result: "py-2 bg-red-600 px-6"
```

### Usage in Components
```tsx
<div className={cn(
  "rounded-lg border",
  isActive && "bg-blue-50",
  variant === "outline" && "border-blue-600"
)}>
  {children}
</div>
```

## Global Styles

### CSS Variables Structure
```css
/* app/globals.css */

@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    /* Light theme variables */
    --background: 0 0% 100%;
    /* ... */
  }

  .dark {
    /* Dark theme variables */
    --background: 0 0% 3.6%;
    /* ... */
  }
}

@layer components {
  /* Custom component classes */
  .container {
    @apply max-w-7xl mx-auto px-4;
  }
}
```

## Cookie Consent Banner

### Purpose
GDPR compliance: Collect user consent for cookies.

### Implementation
```tsx
// components/cookie-consent.tsx
import CookieConsent from "react-cookie-consent"

export default function CookieConsentBanner() {
  return (
    <CookieConsent
      location="bottom"
      buttonText="Accept"
      cookieName="myWebsiteCookie"
      expires={150}
      onAccept={() => {
        // Track analytics
      }}
    >
      This website uses cookies for analytics and user experience.
    </CookieConsent>
  )
}
```

### Placement
```tsx
// In root layout
<CookieConsentBanner />
```

## Footer Navigation

### Structure
```tsx
<footer className="border-t mt-12 py-8 text-center">
  <div className="flex flex-wrap gap-4 justify-center">
    <a href="/privacy-policy">Privacy</a>
    <a href="/cookies">Cookies</a>
    <a href="/terms">Terms</a>
    <a href="/imprint">Imprint</a>
    <a href="/data-processing-addendum">DPA</a>
  </div>
  <p>© {new Date().getFullYear()} Pro Boost. All rights reserved.</p>
</footer>
```

### Related Pages
- `/privacy-policy`: Data privacy information
- `/cookies`: Cookie policy details
- `/terms`: Terms of service
- `/imprint`: Legal imprint (required in EU)
- `/data-processing-addendum`: DPA for GDPR

## Important Patterns

### Client Component Declaration
```tsx
"use client"  // Must be first line!

// Theme and interactive components must be client
export default function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  // ...
}
```

### Hydration Issues
```typescript
// Prevent hydration mismatch
suppressHydrationWarning  // In <html> tag for themes

// Or use mounted check
const [mounted, setMounted] = useState(false)
useEffect(() => setMounted(true), [])
if (!mounted) return null  // Don't render theme-dependent content
```

### Dark Mode Transitions
Disable during theme change to prevent flash:
```tsx
<ThemeProvider
  disableTransitionOnChange  // Prevent white flash
>
```

## Testing Checklist
- [ ] Theme toggle switches between light/dark
- [ ] CSS variables update on theme switch
- [ ] Error boundary catches and displays errors
- [ ] Workflow progress shows correct step
- [ ] All form components render correctly
- [ ] Form validation works
- [ ] Cookie consent banner displays
- [ ] Footer links work
- [ ] Mobile responsive on all components
- [ ] Dark mode colors have sufficient contrast
- [ ] No hydration warnings in console

## Important Gotchas

⚠️ **Theme Not Persisting**: Make sure `next-themes` is properly initialized and localStorage is enabled.

⚠️ **Hydration Mismatch**: SSR server renders in light mode, client hydrates with system theme → mismatch. Use `suppressHydrationWarning` or mounted check.

⚠️ **CSS Variable Scope**: Variables must be in `:root` or `.dark` for global access. Component-scoped variables won't work with Tailwind.

⚠️ **Ref Forwarding**: Form components must forward refs for React Hook Form integration:
```typescript
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ ...props }, ref) => <input ref={ref} {...props} />
)
```

⚠️ **Event Handler Errors**: Error boundary only catches render errors, not event handlers. Use try/catch in click handlers.
