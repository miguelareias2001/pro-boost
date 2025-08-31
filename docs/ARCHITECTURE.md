# Architecture Overview

Pro Boost is a simple Next.js application with AI document generation capabilities.

## System Overview

```
User Interface (Next.js) → API Routes → External Services (Google AI, Stripe)
```

### Components
- **Frontend**: Next.js 15 with App Router, React 18, TypeScript, Tailwind CSS + shadcn/ui
- **Backend**: 2 API routes for document generation and payment processing
- **External Services**: Google Gemini AI for content generation, Stripe for payments

## Application Flow

1. **Document Selection** → User selects document types on home page (`app/page.tsx`)
2. **Style Selection** → User chooses up to 3 styles from 6 options (`app/styles/page.tsx`)
3. **Form Input** → User fills personal/professional information (`app/form/page.tsx`)
4. **Payment** → Stripe processes payment for selected documents (`app/checkout/page.tsx`)
5. **Generation** → Google Gemini AI generates 3 variations per style (`app/generate/page.tsx`)
6. **Download** → Documents provided as PDF (resume) or HTML (business card, email signature)

## File Structure

```
pro-boost/
├── app/
│   ├── api/
│   │   ├── generate-document/route.ts    # AI document generation
│   │   └── create-payment-intent/route.ts # Stripe payment processing
│   ├── checkout/page.tsx                 # Payment page
│   ├── form/page.tsx                     # User information form
│   ├── generate/page.tsx                 # Document generation & download
│   ├── styles/page.tsx                   # Style selection
│   ├── layout.tsx                        # Root layout with theme
│   └── page.tsx                          # Home/document selection
├── components/
│   ├── ui/                               # shadcn/ui components
│   └── theme-toggle.tsx                  # Dark/light mode toggle
├── lib/utils.ts                          # Tailwind utilities
└── package.json                          # Project dependencies
```

## Key Technologies

- **@ai-sdk/google** - Google Gemini AI integration
- **stripe** + **@stripe/react-stripe-js** - Payment processing
- **jspdf** - PDF generation for resumes
- **react-hook-form** + **zod** - Form validation
- **next-themes** - Dark/light mode support
- **tailwindcss** + **shadcn/ui** - Styling and components

## Data Models

### Document Types
```typescript
type DocumentType = "resume" | "business-card" | "email-signature"
```

### Styles  
```typescript
type Style = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"
```

### Form Data Structure
```typescript
type FormData = {
  // Personal (all documents)
  fullName: string
  email: string
  phone: string
  address: string
  website?: string
  linkedin?: string
  
  // Resume-specific
  professionalSummary?: string
  experience?: Array<{company: string, position: string, duration: string, description: string}>
  education?: Array<{institution: string, degree: string, year: string}>
  skills?: string[]
  
  // Business Card/Email Signature
  jobTitle?: string
  company?: string
  department?: string // Email signature only
}
```