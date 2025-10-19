# Pro Boost - Feature Documentation

Detailed technical documentation for each feature in the Pro Boost application.

## � Getting Started

**New to the project?** Start here:
1. Read the root [README.md](../../README.md) for overview
2. Follow [docs/SETUP.md](../../docs/SETUP.md) to set up locally
3. Come back here to understand each feature

---

## 📚 Documentation Structure

This folder contains 8 detailed guides covering the complete user workflow and infrastructure:

### Core User Workflow (Steps 1-6)

Users follow this linear workflow to generate documents:

| # | Feature | Link | Purpose |
|---|---------|------|---------|
| 1 | **Document Selection** | [01-DOCUMENT-SELECTION.md](01-DOCUMENT-SELECTION.md) | Choose which documents to generate (resume, business card, email signature) |
| 2 | **Form Data Collection** | [02-FORM-DATA-COLLECTION.md](02-FORM-DATA-COLLECTION.md) | Gather personal and professional information from user |
| 3 | **Style Selection** | [03-STYLE-SELECTION.md](03-STYLE-SELECTION.md) | Choose 1-3 visual design styles for documents |
| 5 | **Payment Processing** | [05-PAYMENT-PROCESSING.md](05-PAYMENT-PROCESSING.md) | Stripe integration for secure payments |
| 4 | **AI Document Generation** | [04-AI-DOCUMENT-GENERATION.md](04-AI-DOCUMENT-GENERATION.md) | Google Gemini AI generates custom documents |
| 6 | **Document Download** | [06-DOCUMENT-DOWNLOAD.md](06-DOCUMENT-DOWNLOAD.md) | Delivery and download of generated files |

### Additional Features & Infrastructure

| # | Feature | Link | Purpose |
|---|---------|------|---------|
| 7 | **Resume Evaluation** | [07-RESUME-EVALUATION.md](07-RESUME-EVALUATION.md) | Standalone tool: upload resume, get AI-powered feedback |
| 8 | **UI/UX Infrastructure** | [08-UI-UX-INFRASTRUCTURE.md](08-UI-UX-INFRASTRUCTURE.md) | Theme system, components, error handling, accessibility |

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

## 🔗 Related Documentation

### Project Files
- **`.github/copilot-instructions.md`** - AI agent guidance (reference for Copilot/Claude)
- **`package.json`** - Dependencies and build scripts
- **`next.config.mjs`** - Next.js configuration
- **`tsconfig.json`** - TypeScript configuration
- **`tailwind.config.ts`** - Tailwind CSS configuration

### Type Definitions
- **`lib/types.ts`** - All TypeScript interfaces and types

### Main Code
- **`app/`** - All routes and pages (organized by workflow step)
- **`components/`** - UI components and infrastructure

## 💡 Key Concepts (Quicklinks)

### Payment & Pricing
- **Currency**: Always EUR (€)
- **Amounts**: Stored in cents (€5 = 500)
- **Pricing**: See docs/05-PAYMENT-PROCESSING.md and docs/01-DOCUMENT-SELECTION.md

### Data Persistence
- **localStorage**: Used for form data and selections between steps
- **URL Params**: Document types passed via query strings
- **Stripe Metadata**: Customer info stored in payment intent

### AI Generation
- **Model**: Google Gemini 2.0 Flash
- **Constraint**: Inline CSS only (no external assets)
- **Styles**: 6 variants (modern, classic, creative, minimal, corporate, vibrant)
- **Output**: Pure HTML strings

### UI System
- **Theme**: Dark/light via `next-themes` and CSS variables (HSL)
- **Components**: Radix UI + Tailwind CSS
- **Accessibility**: WCAG AA contrast, semantic HTML

## 🚀 Getting Started with Development

### First Time Setup
```bash
# 1. Install dependencies
npm install

# 2. Set up environment variables
cp .env.example .env.local
# Edit .env.local and add your API keys:
# - GOOGLE_GENERATIVE_AI_API_KEY
# - STRIPE_SECRET_KEY
# - NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY

# 3. Start development server
npm run dev

# 4. Open http://localhost:3000
```

### Making Changes
1. Identify which domain your change affects
2. Read relevant domain documentation
3. Check existing patterns in that domain
4. Test against the checklist provided
5. Reference gotchas before committing

## 📞 Common Scenarios

### "I need to add a new field to the form"
→ See **Common Tasks** in [02-FORM-DATA-COLLECTION.md](02-FORM-DATA-COLLECTION.md)

### "I need to change document pricing"
→ See **Common Tasks** in [01-DOCUMENT-SELECTION.md](01-DOCUMENT-SELECTION.md) and [05-PAYMENT-PROCESSING.md](05-PAYMENT-PROCESSING.md)

### "I need to add a new style"
→ See **Common Tasks** in [03-STYLE-SELECTION.md](03-STYLE-SELECTION.md) and [04-AI-DOCUMENT-GENERATION.md](04-AI-DOCUMENT-GENERATION.md)

### "I need to modify AI output"
→ See **Implementation Details** in [04-AI-DOCUMENT-GENERATION.md](04-AI-DOCUMENT-GENERATION.md)

### "I need to add a new page/route"
→ See **File Organization** in [00-INDEX.md](00-INDEX.md)

### "I need to style something"
→ See **Theme System** and **Form Components** in [08-UI-UX-INFRASTRUCTURE.md](08-UI-UX-INFRASTRUCTURE.md)

## ⚠️ Critical Patterns to Remember

1. **Inline CSS Only**: Generated documents must use inline `style` attributes, not `<style>` tags
2. **Currency in Cents**: Stripe amounts are always EUR in cents (€5 = 500)
3. **localStorage State**: Data flows between steps via localStorage
4. **Ref Forwarding**: Form components must forward refs for React Hook Form
5. **useRef for One-Time Ops**: Prevent duplicate API calls in React StrictMode
6. **CSS Variables**: Use `hsl(var(--name))` not hardcoded colors
7. **Query Params**: Document types in URL enable bookmarking and back button

## 📊 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     Pro Boost Application                    │
├─────────────────────────────────────────────────────────────┤
│                   UI/UX Infrastructure (Domain 8)            │
│  Theme System │ Error Boundary │ Components │ Utilities     │
├─────────────────────────────────────────────────────────────┤
│                    Core Workflow (Domains 1-5)               │
│                                                               │
│  Selection → Form Data → Styles → Payment → Generation      │
│  (Domain 1)  (Domain 2) (Domain 3) (Domain 5) (Domain 6)   │
│                                                               │
├─────────────────────────────────────────────────────────────┤
│                  Core Systems (Domains 4 & 7)               │
│         AI Generation (4)    │    Resume Evaluation (7)     │
│         Gemini Prompting     │    File Upload & Analysis    │
├─────────────────────────────────────────────────────────────┤
│                    External Services                         │
│         Google Gemini AI    │    Stripe Payments            │
└─────────────────────────────────────────────────────────────┘
```

## 🔍 Document Index by Feature

| Feature | Primary Doc | Related Docs |
|---------|------------|--------------|
| Document types | Domain 1 | Domains 2, 3, 4 |
| Form validation | Domain 2 | Domain 1 |
| Style variants | Domain 3 | Domains 4, 8 |
| AI generation | Domain 4 | Domains 2, 3, 5, 6 |
| Payments | Domain 5 | Domains 1, 3, 6, 7 |
| Downloads | Domain 6 | Domains 4, 5 |
| Resume evaluation | Domain 7 | Domain 4 |
| Dark mode | Domain 8 | Domains 1-7 |
| Error handling | Domain 8 | All domains |

---

**Last Updated:** October 2025  
**Scope:** Pro Boost v1.0 - Complete SaaS application

## 🎓 Learning Paths

### Backend Developer
1. Index (00)
2. Document Generation (04) → Payment (05)
3. Resume Evaluation (07)
4. Infrastructure (08)

### Frontend Developer
1. Index (00)
2. Selection (01) → Form (02) → Styles (03) → Download (06)
3. Infrastructure (08)
4. Document Generation (04)

### Full Stack Developer
Read all 8 domain docs in order: 00 → 01 → 02 → 03 → 04 → 05 → 06 → 07 → 08

### Product Manager
1. Index (00) - High level overview
2. Core Workflow: 01 → 02 → 03 → 05 → 06
3. Bonus: 07 (Resume Evaluation)

## 📞 Support & Questions

- **Unclear documentation?** Check related domains
- **Code questions?** See "Implementation Details" sections
- **Testing questions?** See "Testing Checklist"
- **Error help?** See "Important Gotchas" and "Error Handling"

---

**Last Updated**: October 2025
**Status**: Complete initial documentation
**Maintained By**: Development Team
