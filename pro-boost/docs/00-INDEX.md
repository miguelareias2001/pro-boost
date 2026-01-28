# Pro Boost Documentation Index

## Project Overview

**Pro Boost** is a Next.js 15 SaaS application that generates AI-powered professional documents (resumes, business cards, email signatures) using Google's Gemini 2.0 Flash AI. It also features a resume evaluation tool for providing detailed feedback on resume quality.

### Quick Stats
- **Framework**: Next.js 15.2.4
- **Language**: TypeScript (strict mode)
- **AI Engine**: Google Gemini 2.0 Flash
- **Payment**: Stripe (EUR)
- **UI**: Radix UI + Tailwind CSS
- **Deployment**: Vercel

---

## Domain Documentation

The project is organized into 8 interconnected domains. Each domain has its own comprehensive documentation:

### Core User Workflow (Linear 5-Step Process)

#### 1. **Document Selection** - `docs/01-DOCUMENT-SELECTION.md`
Where users choose which documents to generate.
- **Files**: `app/page.tsx`, `lib/types.ts`
- **Key Concept**: Bundle pricing (€7.99 for all 3 documents saves €2)
- **Output**: Query parameters with selected types

#### 2. **Form Data Collection** - `docs/02-FORM-DATA-COLLECTION.md`
Multi-step form gathering personal and professional information.
- **Files**: `app/form/page.tsx`, `lib/types.ts`
- **Key Concept**: Dynamic arrays (experience, education, skills)
- **Storage**: localStorage persistence between steps
- **Output**: FormData object saved for next steps

#### 3. **Style Selection** - `docs/03-STYLE-SELECTION.md`
Users choose visual designs for their documents (up to 3 styles).
- **Files**: `app/styles/page.tsx`, `lib/types.ts`
- **Key Concept**: 6 style variants (modern, classic, creative, minimal, corporate, vibrant)
- **Max Constraint**: 3 styles per order
- **Output**: Cost calculation (docs × styles)

#### 4. **AI Document Generation** - `docs/04-AI-DOCUMENT-GENERATION.md`
Core engine generating HTML/PDF documents via Gemini AI.
- **Files**: `app/api/generate-document/route.ts`, `app/generate/page.tsx`
- **Key Concept**: Strict output constraints (inline CSS only, no external assets)
- **Innovation**: Style-specific tokens ensure visual differentiation
- **Output**: HTML strings for each document-style combination

#### 5. **Payment Processing** - `docs/05-PAYMENT-PROCESSING.md`
Stripe integration for collecting payment before generation.
- **Files**: `app/api/create-payment-intent/route.ts`, `app/checkout/page.tsx`
- **Key Concept**: EUR currency, amounts in cents
- **PCI Compliance**: Card data never touches server
- **Output**: Success → redirect to generation

#### 6. **Document Download** - `docs/06-DOCUMENT-DOWNLOAD.md`
Final step where users receive and download generated files.
- **Files**: `app/generate/page.tsx`
- **Key Concept**: Automatic generation after payment, progress tracking
- **Features**: Download individual files, preview HTML
- **Output**: Downloaded HTML/PDF files

### Bonus Feature

#### 7. **Resume Evaluation** - `docs/07-RESUME-EVALUATION.md`
Standalone AI-powered resume analysis tool (monetized at €3.99).
- **Files**: `app/evaluate/page.tsx`, `app/api/evaluate-resume/route.ts`
- **Key Concept**: File upload (PDF/DOC/DOCX) → Gemini analysis → detailed feedback
- **8 Criteria**: Format, structure, achievement orientation, quantification, ATS, relevance, education, grammar
- **Output**: Scores, strengths, improvements, quick wins, ATS tips
- **Pricing**: €3.99 flat fee per evaluation

### Infrastructure

#### 8. **UI/UX Infrastructure** - `docs/08-UI-UX-INFRASTRUCTURE.md`
Foundational systems supporting all domains.
- **Files**: Theme system, error boundary, form components, utilities
- **Key Systems**: 
  - `next-themes` for dark mode
  - Radix UI for accessible components
  - Error boundary for error catching
  - Workflow progress indicator
  - CSS variables in HSL format
- **Output**: Consistent, accessible UI across app

---

## Data Flow Diagram

```
HOME (Document Selection)
    ↓ [types: resume, business-card]
FORM (Data Collection)
    ↓ [formData: name, email, experience, etc.]
STYLES (Style Selection)
    ↓ [selectedStyles: modern, classic, creative]
CHECKOUT (Payment)
    ↓ [Stripe confirms payment]
GENERATE (Document Generation)
    ↓ [AI generates all documents]

[335 more lines in file. Use offset=101 to continue]
