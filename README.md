# Pro Boost - AI-Powered Professional Document Generator

![Pro Boost](https://img.shields.io/badge/Pro%20Boost-AI%20Document%20Generator-blue)
![Next.js](https://img.shields.io/badge/Next.js-15.2.4-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3.4-38B2AC)

Pro Boost is a modern, AI-powered web application that generates professional documents including resumes, business cards, and email signatures. Using Google's Gemini AI model, it creates personalized, high-quality documents with multiple style variations to help users build their professional brand.

## 🌟 Features

### Document Generation
- **AI-Powered Content**: Leverages Google's Gemini 1.5 Pro model for intelligent document creation
- **Multiple Document Types**:
  - Professional Resumes (PDF format)
  - Business Cards (HTML format, print-ready)
  - Email Signatures (HTML format, email client compatible)
- **Style Variations**: Choose from 6 professional styles with 3 unique variations each
- **ATS-Friendly**: Resume formats optimized for Applicant Tracking Systems

### Styling Options
- **Modern**: Clean, contemporary designs
- **Classic**: Traditional, professional layouts  
- **Creative**: Unique, standout designs
- **Minimal**: Simple, elegant formatting
- **Corporate**: Business-focused styling
- **Vibrant**: Bold, colorful designs

### User Experience
- **Intuitive Interface**: Step-by-step guided process
- **Real-time Preview**: See your documents as they're being created
- **Responsive Design**: Works seamlessly on desktop and mobile devices
- **Dark/Light Mode**: Toggle between themes for comfortable viewing
- **Progress Tracking**: Visual indicators throughout the generation process

### Technical Features
- **Stripe Integration**: Secure payment processing
- **Modern Stack**: Built with Next.js 15, TypeScript, and Tailwind CSS
- **Component Library**: Uses shadcn/ui for consistent, accessible components
- **PDF Generation**: High-quality PDF output for resumes
- **HTML Export**: Clean, inline-styled HTML for business cards and signatures

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- npm or pnpm
- Google AI API Key (for Gemini)
- Stripe API Keys (for payments)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/miguelareias2001/personal-branding-package.git
   cd personal-branding-package/pro-boost
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   pnpm install
   ```

3. **Set up environment variables**
   Create a `.env.local` file in the pro-boost directory:
   ```env
   # Google AI API Key (required for document generation)
   GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_api_key_here
   
   # Stripe Keys (required for payments)
   STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
   ```

4. **Run the development server**
   ```bash
   npm run dev
   # or
   pnpm dev
   ```

5. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## 📖 User Guide

### Step 1: Select Document Types
- Choose from Resume, Business Card, or Email Signature
- Select multiple types if needed
- View pricing for each document type

### Step 2: Choose Styles  
- Select up to 3 different styles from the available options
- Preview how each style will look
- Each style generates 3 unique variations

### Step 3: Fill Out Information
- **Personal Details**: Name, email, phone, address, website, LinkedIn
- **Resume Specific**: Professional summary, work experience, education, skills
- **Business Card Specific**: Job title, company information
- **Email Signature Specific**: Department information

### Step 4: Review and Payment
- Review your selections and total cost
- Complete secure payment through Stripe
- Pricing:
  - Resume: $5 (3 variations)
  - Business Card: $2 (3 variations)
  - Email Signature: $2 (3 variations)

### Step 5: Generate Documents
- Watch the real-time generation process
- AI creates unique variations based on your style selections
- Download completed documents in appropriate formats

## 🛠️ Development

### Project Structure
```
pro-boost/
├── app/
│   ├── api/
│   │   ├── create-payment-intent/    # Stripe payment processing
│   │   └── generate-document/        # AI document generation
│   ├── checkout/                     # Payment and order review
│   ├── form/                        # User information input
│   ├── generate/                    # Document generation page
│   ├── styles/                      # Style selection page
│   ├── globals.css                  # Global styles
│   ├── layout.tsx                   # Root layout
│   └── page.tsx                     # Home page
├── components/
│   ├── ui/                          # shadcn/ui components
│   └── theme-toggle.tsx             # Dark/light mode toggle
├── lib/
│   └── utils.ts                     # Utility functions
└── public/                          # Static assets
```

### Available Scripts
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Key Technologies
- **Frontend**: Next.js 15, React 18, TypeScript
- **Styling**: Tailwind CSS, shadcn/ui components
- **AI**: Google Gemini 1.5 Pro via @ai-sdk/google
- **Payments**: Stripe with React Stripe.js
- **PDF Generation**: jsPDF
- **Form Handling**: React Hook Form with Zod validation

## 🏗️ Architecture

### Frontend Architecture
- **App Router**: Uses Next.js 15 App Router for modern routing
- **Server Components**: Optimized rendering with React Server Components  
- **Client Components**: Interactive components marked with "use client"
- **TypeScript**: Full type safety throughout the application

### API Architecture
- **RESTful APIs**: Clean API endpoints for different functionalities
- **Route Handlers**: Next.js API routes for server-side logic
- **Error Handling**: Comprehensive error handling with fallback responses

### Document Generation Flow
1. User submits form data and style preferences
2. API validates input and prepares prompts
3. Google Gemini AI generates HTML/CSS content
4. Content is cleaned and formatted
5. PDFs generated for resumes using jsPDF
6. Files prepared for download

### Payment Flow
1. User reviews order and initiates payment
2. Stripe Payment Intent created with order metadata
3. Secure payment processing through Stripe Elements
4. Payment confirmation triggers document generation
5. User redirected to generation page

## 🔧 Configuration

### Google AI API Setup
1. Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Create a new API key for Gemini
3. Add the key to your `.env.local` file as `GOOGLE_GENERATIVE_AI_API_KEY`

### Stripe Setup
1. Create a Stripe account at [stripe.com](https://stripe.com)
2. Get your API keys from the Stripe Dashboard
3. Add both secret and publishable keys to your `.env.local` file
4. Configure webhook endpoints for production deployments

### Environment Variables
```env
# Required
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_api_key
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key

# Optional
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## 🐛 Troubleshooting

### Common Issues

**Build Errors**
- Ensure all environment variables are properly set
- Check that API keys are valid and have proper permissions
- Run `npm install` to ensure all dependencies are installed

**Document Generation Fails**
- Verify Google AI API key is correct and has quota available
- Check network connectivity to Google AI services
- Review the browser console for detailed error messages

**Payment Processing Issues**
- Confirm Stripe keys are correctly configured
- Check Stripe Dashboard for payment logs
- Ensure you're using test keys in development

**Styling Issues**
- Clear your browser cache and restart the dev server
- Ensure Tailwind CSS is properly configured
- Check for any conflicting CSS styles

### Debug Mode
Enable detailed logging by checking the browser console and server logs. The application provides comprehensive error messages to help identify issues.

## 📚 API Documentation

### POST /api/generate-document
Generates a document using AI based on provided parameters.

**Request Body:**
```json
{
  "type": "resume" | "business-card" | "email-signature",
  "formData": {
    "fullName": "string",
    "email": "string",
    "phone": "string",
    // ... other form fields
  },
  "style": "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant",
  "variation": 1 | 2 | 3
}
```

**Response:**
```json
{
  "content": "string", // Generated HTML content
  "type": "string",
  "style": "string", 
  "variation": number
}
```

### POST /api/create-payment-intent
Creates a Stripe payment intent for order processing.

**Request Body:**
```json
{
  "amount": number, // Amount in cents
  "types": ["string"], // Selected document types
  "styles": ["string"], // Selected styles
  "formData": object // User form data
}
```

**Response:**
```json
{
  "clientSecret": "string" // Stripe client secret for payment
}
```

## 🚀 Deployment

### Vercel (Recommended)
1. Push your code to GitHub
2. Connect your repository to Vercel
3. Configure environment variables in Vercel dashboard
4. Deploy automatically on every push to main branch

### Other Platforms
The application can be deployed to any platform that supports Next.js:
- Netlify
- Railway
- Heroku
- AWS Amplify
- DigitalOcean App Platform

### Production Considerations
- Use production API keys for Stripe and Google AI
- Configure proper CORS settings
- Set up monitoring and error tracking
- Enable analytics for usage tracking
- Configure proper caching strategies

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow TypeScript best practices
- Use proper component composition
- Write meaningful commit messages
- Test your changes thoroughly
- Follow the existing code style

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue on GitHub
- Check the troubleshooting section above
- Review the API documentation

## 🙏 Acknowledgments

- Google AI for providing the Gemini API
- Stripe for secure payment processing
- shadcn/ui for beautiful component library
- Vercel for hosting and deployment platform
