# Getting Started with Pro Boost Documentation

Welcome back to Pro Boost! You've been away, so let's get you up to speed quickly.

## 🎯 You Are Here

**Goal**: Pick up where you left off and continue development on Pro Boost  
**Status**: Complete domain-specific documentation now available  
**Time to Productivity**: 15-60 minutes depending on what you're doing

---

## ⚡ Quick Orientation (5 minutes)

### What is Pro Boost?
A Next.js SaaS app that generates AI-powered professional documents (resumes, business cards, email signatures) using Google Gemini AI and Stripe for payments.

### The Main Workflow (5 Steps)
```
1. Select Documents (home page)
   ↓
2. Fill Form (personal/professional info)
   ↓
3. Choose Styles (pick 1-3 visual designs)
   ↓
4. Pay with Stripe (€2-€7)
   ↓
5. Download Generated Documents
```

Plus a bonus: **Resume Evaluation** (pay €3.99, upload resume, get AI analysis)

### Tech Stack
- **Frontend**: Next.js 15, React 18, TypeScript, Tailwind CSS, shadcn/ui, Radix UI
- **Backend**: Next.js API routes, Node.js
- **AI**: Google Gemini 2.0 Flash
- **Payments**: Stripe (EUR currency)
- **Theming**: next-themes (dark/light mode)

---

## 📚 Documentation Available

You now have **10 comprehensive documents** covering every aspect of the project:

### Core User Workflow (Steps 1-6)
Users follow this linear workflow to generate documents:

| # | Feature | Link | Purpose |
|---|---------|------|---------|
| 1 | Document Selection | [01-DOCUMENT-SELECTION.md](01-DOCUMENT-SELECTION.md) | Choose which documents to generate (resume, business card, email signature) |
| 2 | Form Data | [02-FORM-DATA-COLLECTION.md](02-FORM-DATA-COLLECTION.md) | Gather personal and professional information from user |
| 3 | Style Selection | [03-STYLE-SELECTION.md](03-STYLE-SELECTION.md) | Choose 1-3 visual design styles for documents |
| 4 | AI Document Generation | [04-AI-DOCUMENT-GENERATION.md](04-AI-DOCUMENT-GENERATION.md) | Google Gemini AI generates custom documents |
| 5 | Payment | [05-PAYMENT-PROCESSING.md](05-PAYMENT-PROCESSING.md) | Stripe integration for secure payments |
| 6 | Document Download | [06-DOCUMENT-DOWNLOAD.md](06-DOCUMENT-DOWNLOAD.md) | Delivery and download of generated files |

### Additional Features & Infrastructure

| # | Feature | Link | Purpose |
|---|---------|------|---------|
| 7 | Resume Evaluation | [07-RESUME-EVALUATION.md](07-RESUME-EVALUATION.md) | Standalone tool: upload resume, get AI-powered feedback |
| 8 | UI/UX Infrastructure | [08-UI-UX-INFRASTRUCTURE.md](08-UI-UX-INFRASTRUCTURE.md) | Theme system, components, error handling, accessibility |

---

## 🎯 How to Use This Documentation

### I'm a Frontend Developer
Focus on these docs:
1. [01-DOCUMENT-SELECTION.md](01-DOCUMENT-SELECTION.md) - UI components, state management
2. [03-STYLE-SELECTION.md](03-STYLE-SELECTION.md) - Style picker interface
3. [02-FORM-DATA-COLLECTION.md](02-FORM-DATA-COLLECTION.md) - Form validation and submission
4. [06-DOCUMENT-DOWNLOAD.md](06-DOCUMENT-DOWNLOAD.md) - File download handling
5. [08-UI-UX-INFRASTRUCTURE.md](08-UI-UX-INFRASTRUCTURE.md) - Theme system, components

### I'm a Backend Developer
Focus on these docs:
1. [04-AI-DOCUMENT-GENERATION.md](04-AI-DOCUMENT-GENERATION.md) - AI integration, prompts, output
2. [05-PAYMENT-PROCESSING.md](05-PAYMENT-PROCESSING.md) - Stripe integration, webhooks
3. [07-RESUME-EVALUATION.md](07-RESUME-EVALUATION.md) - File upload, analysis engine
4. [00-INDEX.md](00-INDEX.md) - Data models, API contracts

### For New Team Members
1. Read root [README.md](../../README.md) (5 min)
2. Read [00-INDEX.md](00-INDEX.md) (10 min)
3. Skim relevant feature docs for your role (15 min)
4. Deep-dive into feature docs as needed for your tasks

### For Feature Development
1. Find your domain in the docs
2. Check "Common Tasks" section
3. Reference type definitions and implementation patterns
4. Review "Important Gotchas" before coding

### For Troubleshooting
1. Check "Important Gotchas" in relevant domain doc
2. Search domain docs for error messages
3. Review error handling sections
4. Check test checklists for common issues

---

## 📋 Documentation Format

Each domain document includes:

- **Overview**: What this domain does
- **Files Involved**: Which code files are part of this domain
- **Key Concepts**: Core ideas and patterns
- **Data Flow**: How data moves through the domain
- **Implementation Details**: Code examples and explanations
- **Common Tasks**: How to add features or modify behavior
- **Testing Checklist**: Verify the domain works correctly
- **Important Gotchas**: Common mistakes and how to avoid them

---

## 🔗 Related Documentation

### Project Files
- [`.github/copilot-instructions.md`](../../.github/copilot-instructions.md) - AI agent guidance (reference for Copilot/Claude)
- [`package.json`](../../package.json) - Dependencies and build scripts
- [`next.config.mjs`](../../next.config.mjs) - Next.js configuration
- [`tsconfig.json`](../../tsconfig.json) - TypeScript configuration
- [`tailwind.config.ts`](../../tailwind.config.ts) - Tailwind CSS configuration

### Type Definitions
- [`lib/types.ts`](../lib/types.ts) - All TypeScript interfaces and types

### Main Code
- [`app/`](../app/) - All routes and pages (organized by workflow step)
- [`components/`](../components/) - UI components and infrastructure

---

## 💡 Key Concepts (Quicklinks)

### Pricing & Currency
- **Currency**: Always EUR (€)
- **Amounts**: Stored in cents (€5 = 500)
- **Pricing Model**:
  - Individual documents: Resume (€4.99), Business Card (€3.99), Email Signature (€3.99)
  - Bundle deals: All 3 (€7.99), Resume + Business Card (€7.99), Business Card + Email (€7.99)
  - Resume Evaluation: €3.99 flat fee (AI-powered resume analysis)
  - No per-evaluation pricing - flat fee per evaluation

### Data Persistence
- **localStorage**: Used for form data and selections between steps
- **URL Params**: Document types passed via query strings
- **Stripe Metadata**: Customer info stored in payment intent

### AI Generation
- **Model**: Google Gemini 2.0 Flash
- **Output Constraint**: Inline CSS only (no external assets)
- **Document Formats**: Resume (PDF), Business Card (HTML), Email Signature (HTML)
- **Style Variants**: Modern, Classic, Creative, Minimal, Corporate, Vibrant

### UI System
- **Theme**: Dark/light via `next-themes` and CSS variables (HSL format)
- **Components**: Radix UI + Tailwind CSS
- **Accessibility**: WCAG AA contrast, semantic HTML

---

## 🚀 Getting Started with Development

### First Time Setup
```bash
# 1. Install dependencies
npm install

# 2. Set up environment variables
cp .env.example .env.local
# Edit .env.local and add your API keys:
# - NEXT_PUBLIC_GEMINI_API_KEY (Google Gemini 2.0 Flash API key)
# - STRIPE_SECRET_KEY (Stripe secret key - EUR account)
# - NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY (Stripe publishable key)

# 3. Start development server
npm run dev

# 4. Open http://localhost:3000
```

### Making Changes
1. Identify which domain your change affects
2. Read relevant domain documentation
3. Check existing patterns in that domain

---

## 🎯 Where to Go From Here

### Read Documentation
```bash
# Option 1: Web view
open docs/README.md

# Option 2: Terminal view
cat docs/README.md | less
```

### Start Development
```bash
npm run dev          # http://localhost:3000
npm run build        # Production build (~30 seconds)
npm run lint         # TypeScript + ESLint
```

---

*Last Updated: 2026-01-27 to fix pricing documentation discrepancies*
