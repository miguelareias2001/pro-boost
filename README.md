# Pro Boost - AI Document Generator

An AI-powered SaaS application that generates professional resumes, business cards, and email signatures using Google's Gemini AI with Stripe payment processing.

![Next.js](https://img.shields.io/badge/Next.js-15.5.9-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)
![AI](https://img.shields.io/badge/AI-Google%20Gemini-orange)
![Railway](https://img.shields.io/badge/Deploy-Railway-0B0D0E)

## What Pro Boost Does

Generates three types of professional documents with AI-powered content:

| Document | Format | Price | Variations |
|----------|--------|-------|-----------|
| **Resume** | PDF | €4.99 | 3 per style |
| **Business Card** | HTML | €3.99 | 3 per style |
| **Email Signature** | HTML | €3.99 | 3 per style |

**Features:**
- 6 professional style templates
- 3 AI-generated variations per style
- Real-time document generation using Google Gemini 2.0 Flash
- Secure Stripe payment processing
- Dark/light theme support
- Bonus: Resume evaluation tool (€3.99)

---

## Quick Start

### Setup (5 minutes)

```bash
# Clone and navigate
git clone https://github.com/miguelareias2001/personal-branding-package.git
cd personal-branding-package/pro-boost

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env.local
# Edit .env.local with your API keys (see docs/SETUP.md)

# Start development server
npm run dev
```

Visit http://localhost:3000 to access to app.

### Get API Keys

- **Google Gemini:** https://makersuite.google.com/app/apikey
- **Stripe:** https://dashboard.stripe.com/apikeys (use test keys for development)

See [SETUP.md](docs/SETUP.md) for detailed configuration instructions.

---

## Documentation

### For Getting Started
- **[SETUP.md](pro-boost/docs/SETUP.md)** - Complete local setup and configuration guide

### For Using Application
- **[Workflow Documentation](pro-boost/docs/)** - Step-by-step user workflow with 8 detailed guides
- **[API.md](docs/API.md)** - API endpoint reference for integrations

### For Deploying
- **[DEPLOYMENT-RAILWAY.md](pro-boost/docs/DEPLOYMENT-RAILWAY.md)** - Complete Railway deployment guide (recommended)

### For Development
- **[pro-boost/docs/00-INDEX.md](pro-boost/docs/00-INDEX.md)** - Technical architecture and file structure
- **[pro-boost/docs/](pro-boost/docs/)** - Feature-specific domain documentation

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 15.5.9, React 18.3.1, TypeScript 5.9.2, Tailwind CSS, shadcn/ui |
| **Backend** | Node.js, Next.js API Routes |
| **AI** | Google Gemini 2.0 Flash |
| **Payments** | Stripe (EUR) |
| **Utilities** | jsPDF (PDF generation), React Hook Form, Zod (validation) |
| **Theming** | next-themes (dark/light mode) |
| **Deployment** | Railway, Vercel, or any Node.js platform |

---

## Project Structure

```
pro-boost/                    # Main application directory
├── app/
│   ├── api/
│   │   ├── generate-document/        # AI document generation
│   │   └── create-payment-intent/    # Stripe payments
│   ├── checkout/, form/, styles/     # User flow pages
│   ├── generate/                     # Document generation & download
│   ├── layout.tsx                    # Root layout
│   └── page.tsx                      # Homepage
├── components/                       # React components
├── lib/                              # Utilities
└── docs/                             # Feature documentation
```

See [pro-boost/docs/00-INDEX.md](pro-boost/docs/00-INDEX.md) for detailed architecture.

---

## Development Workflow

```bash
# Start development server
npm run dev          # http://localhost:3000

# Build for production
npm run build        # ~30 seconds

# Run linting
npm run lint         # TypeScript & ESLint

# Start production server
npm start
```

## Deployment

Deploy to production on Railway (recommended):

```bash
# 1. Push to GitHub
git push origin main

# 2. Railway auto-deploys from GitHub
# See DEPLOYMENT-RAILWAY.md for step-by-step instructions
```

Alternative platforms: Vercel, Netlify, DigitalOcean, AWS, GCP, Azure.

---

## Key Features

### User Workflow
1. Select document types (Resume, Business Card, Email Signature)
2. Fill personal/professional information
3. Choose design styles (1-3 options)
4. Complete Stripe payment
5. AI generates documents in real-time
6. Download generated files

### Bonus: Resume Evaluation
- Upload PDF/DOC/DOCX resume
- AI analyzes against 8 criteria
- Get actionable improvement suggestions
- Price: €3.99 per evaluation (flat fee)

### Styling System
- 6 professional templates: Modern, Classic, Creative, Minimal, Corporate, Vibrant
- Each template generates 3 unique variations
- Fully customizable via CSS variables

---

## Database & Storage

Currently stateless (no database required). Documents are:
- Generated on-demand via AI
- Temporarily stored in memory
- Delivered directly to user's browser

If you need to store documents:
- Add PostgreSQL via Railway or similar
- Update API endpoints to persist files
- See [pro-boost/docs/04-AI-DOCUMENT-GENERATION.md](pro-boost/docs/04-AI-DOCUMENT-GENERATION.md)

---

## Troubleshooting

**Setup issues?** → See [SETUP.md](pro-boost/docs/SETUP.md#troubleshooting)

**Deployment issues?** → See [DEPLOYMENT-RAILWAY.md](pro-boost/docs/DEPLOYMENT-RAILWAY.md#troubleshooting)

**Development questions?** → See [pro-boost/docs/](pro-boost/docs/)

**API questions?** → See [API.md](docs/API.md)
