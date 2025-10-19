# Pro Boost Documentation Index

## Project Overview

**Pro Boost** is a Next.js 15 SaaS application that generates AI-powered professional documents (resumes, business cards, email signatures) using Google's Gemini AI. It also features a resume evaluation tool for providing detailed feedback on resume quality.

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

### Core Workflow Domains (Linear 5-Step Process)

#### 1. **Document Selection** - `docs/01-DOCUMENT-SELECTION.md`
Where users choose which documents to generate.
- **Files**: `app/page.tsx`, `lib/types.ts`
- **Key Concept**: Bundle pricing (€7 for all 3 documents saves €2)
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
Standalone AI-powered resume analysis tool (monetized at €0.40).
- **Files**: `app/evaluate/page.tsx`, `app/api/evaluate-resume/route.ts`
- **Key Concept**: File upload (PDF/DOC/DOCX) → Gemini analysis → detailed feedback
- **8 Criteria**: Format, structure, achievement orientation, quantification, ATS, relevance, education, grammar
- **Output**: Scores, strengths, improvements, quick wins, ATS tips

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
DOWNLOAD (Results)
    ↓ [User downloads files]

BONUS: EVALUATE (Resume Evaluation)
    ↓ [File upload → Payment → AI Analysis]
```

---

## Key Technologies

| Technology | Purpose | Location |
|-----------|---------|----------|
| **Next.js 15** | Framework | `app/` directory |
| **TypeScript** | Type safety | All `.ts`, `.tsx` files |
| **Google Gemini 2.0** | AI generation & evaluation | `app/api/` routes |
| **Stripe** | Payment processing | `app/checkout/`, `app/api/create-payment-intent` |
| **Radix UI** | Accessible components | `components/ui/` |
| **Tailwind CSS** | Styling | `tailwind.config.ts` |
| **next-themes** | Dark mode | `components/theme-provider.tsx` |
| **React Hook Form** | Form state | `app/form/page.tsx` |
| **i18next** | Internationalization | `app/i18n.ts`, `app/locales/` |
| **Sonner** | Toasts/notifications | Throughout app |

---

## Type System (lib/types.ts)

Core types used throughout the application:

```typescript
// Document Types
type DocumentType = "resume" | "business-card" | "email-signature"

// Style Types (6 variants)
type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"

// Main Data Structures
interface FormData {
  fullName, email, phone, address, website, linkedin,
  jobTitle, company, department,
  professionalSummary,
  experience: ExperienceEntry[],
  education: EducationEntry[],
  skills: string[]
}

interface GeneratedFile {
  id, type, style, variation,
  filename, content, format, size
}
```

---

## Environment Variables

Required for functionality:

```bash
# AI Generation
GOOGLE_GENERATIVE_AI_API_KEY=your_google_api_key

# Payment Processing
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...

# Optional: i18n, analytics, etc.
```

---

## Common Development Workflows

### Adding a New Document Type
1. Add to `DocumentType` union in `lib/types.ts`
2. Create `DocumentOption` in `app/page.tsx`
3. Add style instructions in `app/api/generate-document/route.ts`
4. Add form fields in `app/form/page.tsx`
5. Add generation logic in generate page

### Modifying AI Output
1. Edit prompts in `app/api/generate-document/route.ts`
2. Adjust `STRICT_OUTPUT_CONSTRAINTS` if needed
3. Update style tokens for visual differentiation
4. Test generated output in `/generate` page

### Changing Prices
1. Update `DocumentOption.price` in `app/page.tsx`
2. Update bundle logic if needed
3. Update evaluation price in `app/evaluate/page.tsx`
4. Prices flow automatically through checkout

### Adding Languages
1. Create `app/locales/{lang}/common.json`
2. Add to `resources` in `app/i18n.ts`
3. UI auto-updates via i18next

---

## File Organization

```
pro-boost/
├── app/
│   ├── api/                      # API routes
│   │   ├── generate-document/    # AI document generation
│   │   ├── create-payment-intent/# Stripe payment
│   │   └── evaluate-resume/      # Resume analysis
│   ├── locales/                  # i18n translations
│   │   ├── en/common.json
│   │   └── de/common.json
│   ├── page.tsx                  # Home (Document Selection)
│   ├── form/page.tsx             # Form data collection
│   ├── styles/page.tsx           # Style selection
│   ├── checkout/page.tsx         # Payment
│   ├── generate/page.tsx         # Generation & download
│   ├── evaluate/page.tsx         # Resume evaluation
│   ├── layout.tsx                # Root layout with providers
│   ├── globals.css               # Global styles & CSS vars
│   └── i18n.ts                   # i18n setup
├── components/
│   ├── ui/                       # Radix UI components
│   ├── error-boundary.tsx        # Global error catching
│   ├── workflow-progress.tsx     # Step indicator
│   ├── theme-provider.tsx        # Theme wrapper
│   ├── theme-toggle.tsx          # Theme switcher
│   └── cookie-consent.tsx        # Cookie banner
├── lib/
│   ├── types.ts                  # TypeScript interfaces
│   └── utils.ts                  # cn() utility function
├── docs/                         # This documentation
│   ├── 01-DOCUMENT-SELECTION.md
│   ├── 02-FORM-DATA-COLLECTION.md
│   ├── 03-STYLE-SELECTION.md
│   ├── 04-AI-DOCUMENT-GENERATION.md
│   ├── 05-PAYMENT-PROCESSING.md
│   ├── 06-DOCUMENT-DOWNLOAD.md
│   ├── 07-RESUME-EVALUATION.md
│   └── 08-UI-UX-INFRASTRUCTURE.md
├── public/                       # Static assets
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.mjs
├── .github/
│   └── copilot-instructions.md   # AI agent guidance
└── README.md
```

---

## Build & Deployment

### Local Development
```bash
# Install dependencies
npm install

# Set environment variables
cp .env.example .env.local
# Edit .env.local with your API keys

# Run development server
npm run dev
# Open http://localhost:3000
```

### Build & Production
```bash
# Build for production
npm run build

# Start production server
npm start

# Linting
npm run lint
```

### Deployment
- **Recommended**: Vercel (Next.js native)
- **Also supports**: Any Node.js host
- **Build config**: See `next.config.mjs` for security headers
- **Note**: ESLint/TS errors ignored during build (fix anyway for DX)

---

## Critical Patterns & Gotchas

### 1. Inline CSS Only
Generated documents use **inline CSS only** (no `<style>` tags). Required for:
- Email client compatibility
- Offline functionality
- Print reliability

### 2. Currency in Cents
Stripe amounts always in EUR and as **cents**:
- €5.00 = 500 (cents)
- €0.40 = 40 (cents)

### 3. localStorage State Management
Data persists across steps using localStorage:
- Form data saved in step 2, used in steps 3-5
- Styles saved in step 3, used in step 5-6
- **Gotcha**: Must clear on start or handle missing data

### 4. Query Parameters for URL State
Document types passed via query params:
- `/?types=resume&types=business-card`
- Enables bookmarking, sharing, back button functionality

### 5. Ref Forwarding
Form components must forward refs for React Hook Form:
```typescript
export const Input = forwardRef<HTMLInputElement, Props>(
  ({ ...props }, ref) => <input ref={ref} {...props} />
)
```

### 6. Dark Mode CSS Variables
Use CSS variables, not hardcoded colors:
```tsx
// ✅ Correct
className="bg-background text-foreground"

// ❌ Wrong
className="bg-white dark:bg-gray-900"
```

### 7. Markdown Code Fences
Gemini sometimes wraps HTML in markdown fences. Strip them:
```typescript
html = html.replace(/^```html\n?/, "").replace(/\n?```$/, "")
```

### 8. One-Time Generation
Use `useRef` flag to prevent duplicate generation in React StrictMode:
```typescript
const generationStartedRef = useRef(false)
if (!generationStartedRef.current) {
  generationStartedRef.current = true
  startGeneration()
}
```

---

## Testing Checklist (Full Workflow)

- [ ] **Step 1**: Select 1-3 documents, see price update, navigate to form
- [ ] **Step 2**: Fill form (required: name, email, phone; for resume: summary, 1 exp, 3 skills), save data
- [ ] **Step 3**: Select 1-3 styles, see previews, navigate to checkout with correct total
- [ ] **Step 4**: Enter Stripe test card (4242 4242...), payment succeeds
- [ ] **Step 5**: See "Generating..." progress, all documents complete
- [ ] **Step 6**: Download files, verify names and formats (HTML/PDF)
- [ ] **Bonus**: Upload resume, pay €0.40, see evaluation scores and feedback

---

## Getting Help

### Documentation Structure
1. **Start here**: This index (you are reading it)
2. **Understand a domain**: Read the corresponding `docs/0X-*.md`
3. **Implement a feature**: Check "Common Tasks" in relevant domain doc
4. **Troubleshoot**: See "Important Gotchas" sections
5. **Ask AI**: Reference `.github/copilot-instructions.md`

### Common Questions

**Q: How do I add a new style?**
A: See "Adding a New Style" in `docs/04-AI-DOCUMENT-GENERATION.md` and `docs/03-STYLE-SELECTION.md`

**Q: How does pricing work?**
A: See `docs/01-DOCUMENT-SELECTION.md` (workflow docs) and `docs/05-PAYMENT-PROCESSING.md` (implementation)

**Q: What are the generated documents?**
A: See `docs/04-AI-DOCUMENT-GENERATION.md` for AI generation details and `docs/06-DOCUMENT-DOWNLOAD.md` for download

**Q: How is dark mode implemented?**
A: See "Theme System" in `docs/08-UI-UX-INFRASTRUCTURE.md`

---

## Contributors & Maintenance

- **Owner**: miguelareias2001
- **Branch**: development
- **Repository**: personal-branding-package
- **License**: [Check LICENSE file]

---

## Document Versions

- **Created**: October 2025
- **Last Updated**: October 17, 2025
- **Status**: Complete initial documentation
- **Next**: Maintenance & updates as features evolve

---

## Quick Reference: API Endpoints

| Endpoint | Method | Purpose | Auth |
|----------|--------|---------|------|
| `/api/generate-document` | POST | Generate HTML/PDF | API key |
| `/api/create-payment-intent` | POST | Create Stripe intent | API key |
| `/api/evaluate-resume` | POST | Analyze resume | API key |

---

## Useful Commands

```bash
# Development
npm run dev                  # Start dev server
npm run build               # Build for production
npm start                   # Run production server
npm run lint                # Run ESLint

# Database/Tools
npm run prisma studio       # If Prisma is used
npm test                    # If tests configured

# Maintenance
git push origin development # Push to development branch
git log --oneline           # View commit history
```

---

**Happy coding! 🚀**
