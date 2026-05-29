# Pro Boost — AI Resume Optimizer: Documentation

**Last Updated:** April 2026

---

## What Is Pro Boost?

Pro Boost is a credit-based SaaS application that evaluates and improves resumes using AI. Users purchase credit packs, spend one credit to evaluate their resume against 10 professional criteria, and receive an AI-generated improved version.

**AI Provider:** LLMBase API — deepseek/deepseek-v4-flash
**Payments:** Stripe (EUR)
**Only Resumes:** No business cards, no email signatures, no other document types.

---

## Quick Architecture Overview

```
USER FLOW (3 steps):

1. Buy Credits ───> Stripe Payment ───> JWT credit token in HttpOnly cookie
                                              │
2. Evaluate Resume ─> AI scores 10 criteria ─> consume 1 credit (evaluation half)
                                              │
3. Generate Resume ─> AI writes improved version ─> consume credit (generation half)
```

**Credit tracking:** JWT tokens (client cache) + Stripe metadata (server backup). Race conditions prevented via Vercel KV JTI tracking.

---

## Documentation Index

### Project-Level Files

| File | Description |
|------|-------------|
| `.env.example` | Environment variable template with all required and optional keys |
| `CLAUDE.md` | AI coding assistant guide (Claude Code configuration) |
| `GEMINI.md` | AI coding assistant guide (Google Gemini configuration) |
| `DOCUMENTATION-START-HERE.md` | This file — documentation entry point |
| `DOCUMENTATION-DELIVERED.md` | Documentation deliverables checklist and cross-references |

### Domain Documentation (`docs/`)

| File | Domain | Description |
|------|--------|-------------|
| `docs/GETTING-STARTED.md` | Onboarding | Developer setup guide and first-time orientation |
| `docs/README.md` | Navigation | Learning paths, quick reference, and doc navigation guide |
| `docs/00-INDEX.md` | Overview | Complete project architecture, tech stack, and workflow summary |
| `docs/01-DOCUMENT-SELECTION.md` | Document Selection | Home page, credit pack display, purchase flow entry |
| `docs/02-FORM-DATA-COLLECTION.md` | Form Data | Resume text input, file upload, form validation patterns |
| `docs/03-STYLE-SELECTION.md` | Style Selection | 6 resume style variants, previews, selection constraints |
| `docs/04-AI-DOCUMENT-GENERATION.md` | AI Generation | LLMBase prompts, deepseek/deepseek-v4-flash model config, HTML output constraints |
| `docs/05-PAYMENT-PROCESSING.md` | Payment | Stripe integration, EUR pricing, webhook handling, credit packs |
| `docs/06-DOCUMENT-DOWNLOAD.md` | Download | Resume download, PDF generation (jspdf), file previews |
| `docs/07-RESUME-EVALUATION.md` | Evaluation | AI scoring against 10 criteria (each 0-10), 0-100 weighted overall scoring, feedback generation |
| `docs/08-UI-UX-INFRASTRUCTURE.md` | UI Systems | Theme system, CSS variables, component library, error boundary |

---

## Key Concepts

### Credits

A credit is the atomic unit of value. Each credit entitles the user to one evaluation + one generation cycle. Credits are purchased in packs:

| Pack | Credits | Price | Per-Credit |
|------|---------|-------|------------|
| Trial | 1 | €2.00 | €2.00 |
| Starter | 3 | €5.99 | €2.00 |
| Standard | 10 | €17.99 | €1.80 |
| Professional | 25 | €39.99 | €1.60 |

### JWT Credit Tokens

Credits are encoded in signed JWTs (HS256, 90-day expiry) stored in `__Host-credit-token` HttpOnly cookies. The JWT tracks `creditsTotal` and `creditsUsed`. Each credit consumption returns a fresh JWT.

### Stripe Webhooks

The `/api/webhooks/stripe` endpoint confirms successful payments and triggers credit token minting. Stripe PaymentIntent metadata stores `credits_used` and `last_consumed_jti` as a server-side backup for recovery scenarios.

### Race Condition Handling

Concurrent credit consumption is prevented by tracking JWT IDs (JTIs) in Vercel KV (`lib/consumed-tokens.ts`). The losing request receives the winning request's replacement token instead of a double-spend.

---

## Getting Started

1. Copy `.env.example` to `.env.local` and fill in the 5 required keys
2. `npm install`
3. `npm run dev`
4. Open `http://localhost:3000`

See `docs/GETTING-STARTED.md` for the full setup walkthrough.

---

## Reading Guide by Role

**Frontend Developer:** GETTING-STARTED → 01 → 02 → 03 → 06 → 08
**Backend Developer:** GETTING-STARTED → 04 → 05 → 07 → lib/credits.ts
**Full Stack:** GETTING-STARTED → 00-INDEX → all domain docs
**DevOps:** GETTING-STARTED → .env.example → 05 (webhooks) → cron endpoint

---

*This documentation suite describes the actual Pro Boost codebase. All references to Google Gemini, multi-document generation, and bundle pricing are from a previous version and are no longer accurate.*
