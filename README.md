# Pro Boost - AI Document Generator

An AI-powered application that generates professional resumes, business cards, and email signatures using Google's Gemini AI.

![Next.js](https://img.shields.io/badge/Next.js-15.2.4-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)
![AI](https://img.shields.io/badge/AI-Google%20Gemini-orange)

## What It Does

Pro Boost generates three types of professional documents:
- **Resumes** (PDF) - $5 for 3 AI-generated variations
- **Business Cards** (HTML) - $2 for 3 variations
- **Email Signatures** (HTML) - $2 for 3 variations

**Features:**
- 6 professional styles with 3 variations each
- Google Gemini AI content generation
- Stripe payment processing
- Real-time document generation
- Dark/light theme support

## Quick Start

1. **Setup**
   ```bash
   cd pro-boost
   npm install
   cp .env.example .env.local
   ```

2. **Configure API Keys**
   ```env
   GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_key
   STRIPE_SECRET_KEY=your_stripe_secret_key
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
   ```

3. **Run**
   ```bash
   npm run dev
   ```

4. **Use**
   - Visit http://localhost:3000
   - Select document types and styles
   - Fill out your information
   - Complete payment and generate documents

## Documentation

- [Installation Guide](docs/INSTALLATION.md) - Setup instructions
- [User Guide](docs/USER_GUIDE.md) - How to use the application
- [API Documentation](docs/API.md) - API reference for the 2 endpoints
- [Development Guide](docs/DEVELOPMENT.md) - Contributing and development setup
- [Architecture](docs/ARCHITECTURE.md) - Technical overview
- [Deployment](docs/DEPLOYMENT.md) - Deployment instructions

## Tech Stack

- **Next.js 15** - React framework with App Router
- **Google Gemini AI** - Document content generation
- **Stripe** - Payment processing
- **jsPDF** - PDF generation for resumes
- **Tailwind CSS + shadcn/ui** - Styling and components
