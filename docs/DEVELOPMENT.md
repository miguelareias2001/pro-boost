# Development Guide

This guide covers development setup and contributing to Pro Boost.

## Setup

### Prerequisites
- Node.js 18+
- npm or pnpm

### Quick Start
```bash
git clone https://github.com/miguelareias2001/personal-branding-package.git
cd personal-branding-package/pro-boost
npm install
cp .env.example .env.local  # Add your API keys
npm run dev
```

## Project Structure

```
pro-boost/
├── app/
│   ├── api/                     # API endpoints (2 files)
│   │   ├── generate-document/   # AI document generation
│   │   └── create-payment-intent/ # Stripe payments
│   ├── (pages)/                 # Main app pages (5 files)
│   │   ├── checkout/           # Payment processing
│   │   ├── form/               # User input form
│   │   ├── generate/           # Document generation
│   │   └── styles/             # Style selection
│   ├── layout.tsx              # Root layout
│   └── page.tsx                # Home page
├── components/ui/               # shadcn/ui components
├── lib/utils.ts                 # Utilities
└── package.json                 # Dependencies
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production  
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

## Key Files to Know

- **`app/page.tsx`** - Home page with document type selection
- **`app/api/generate-document/route.ts`** - AI document generation using Google Gemini
- **`app/api/create-payment-intent/route.ts`** - Stripe payment processing
- **`app/form/page.tsx`** - User information input form
- **`app/generate/page.tsx`** - Document generation and download

## Environment Variables

Required for development:
```env
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_api_key
STRIPE_SECRET_KEY=your_stripe_secret_key  
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test locally with `npm run dev`
5. Submit a pull request

## Tech Stack

- **Next.js 15** - React framework with App Router
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **shadcn/ui** - UI components
- **Google Gemini AI** - Document generation
- **Stripe** - Payment processing
- **jsPDF** - PDF generation