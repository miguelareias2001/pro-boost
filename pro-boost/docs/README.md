# Pro Boost — Documentation

Technical documentation for **Pro Boost**, a credit-based AI Resume Optimizer powered by Together AI (Qwen 3.5-9B) with Stripe payments.

## Quick Links

| Document | Description |
|---|---|
| [GETTING-STARTED.md](GETTING-STARTED.md) | Setup guide — install, configure, run |
| [00-INDEX.md](00-INDEX.md) | Quick reference — architecture, API endpoints, key files |
| [01-DOCUMENT-SELECTION.md](01-DOCUMENT-SELECTION.md) | Credit pack pricing, purchase flow, home page |
| [02-FORM-DATA-COLLECTION.md](02-FORM-DATA-COLLECTION.md) | Resume evaluation — upload, scoring, results display |
| [03-STYLE-SELECTION.md](03-STYLE-SELECTION.md) | Style system — 6 resume themes and design tokens |
| [04-AI-DOCUMENT-GENERATION.md](04-AI-DOCUMENT-GENERATION.md) | Together AI integration, generation pipeline, PDF rendering |

## Project Overview

**Pro Boost** is a Next.js 15 SaaS application that provides AI-powered resume optimization:

1. **Buy Credits** — Choose from 4 credit packs (€2.00–€39.99)
2. **Evaluate Resume** — Upload a PDF or paste text; AI scores 10 criteria (each 0-10, overall 0-100)
3. **Generate Resume** — AI creates an optimized, styled resume PDF

### Tech Stack

- **Framework**: Next.js 15 (App Router), TypeScript (strict)
- **AI**: Together AI SDK with Qwen/Qwen3.5-9B
- **Payments**: Stripe (EUR)
- **UI**: Radix UI, Tailwind CSS, shadcn/ui, next-themes
- **PDF**: jsPDF (client-side generation)

### Credit Packs

| Pack | Credits | Price | Per-Credit |
|---|---|---|---|
| Trial | 1 | €2.00 | €2.00 |
| Starter | 3 | €5.99 | €2.00 |
| Standard (Popular) | 10 | €17.99 | €1.80 |
| Professional | 25 | €39.99 | €1.60 |

### Resume Styles

Six visual themes available: `modern`, `classic`, `creative`, `minimal`, `corporate`, `vibrant`

---

*Last Updated: April 2026*
