# Development Guide

This guide is for developers who want to contribute to Pro Boost or understand its codebase in detail.

## Development Environment Setup

### Prerequisites
- Node.js 18.17 or later
- npm or pnpm package manager
- Git for version control
- Code editor (VS Code recommended)

### Quick Setup
```bash
git clone https://github.com/miguelareias2001/personal-branding-package.git
cd personal-branding-package/pro-boost
npm install
cp .env.example .env.local  # Configure your environment variables
npm run dev
```

## Project Architecture

### Technology Stack

**Frontend:**
- **Next.js 15** - React framework with App Router
- **React 18** - UI library with server components
- **TypeScript 5** - Type safety and better developer experience
- **Tailwind CSS 3.4** - Utility-first CSS framework
- **shadcn/ui** - Modern, accessible component library

**Backend:**
- **Next.js API Routes** - Serverless functions
- **Google AI SDK** - Integration with Gemini AI model
- **Stripe** - Payment processing

**Tools:**
- **jsPDF** - PDF generation
- **React Hook Form** - Form handling
- **Zod** - Schema validation
- **Lucide React** - Icon library

### Directory Structure

```
pro-boost/
├── app/                          # Next.js App Router
│   ├── api/                     # API endpoints
│   │   ├── create-payment-intent/ # Stripe payment processing
│   │   └── generate-document/    # AI document generation
│   ├── checkout/               # Payment and order review
│   ├── form/                  # User information input
│   ├── generate/              # Document generation process
│   ├── styles/               # Style selection
│   ├── globals.css           # Global styles
│   ├── layout.tsx           # Root layout
│   └── page.tsx            # Home page
├── components/              # Reusable components
│   ├── ui/                 # shadcn/ui components
│   └── theme-toggle.tsx    # Dark/light mode toggle
├── hooks/                  # Custom React hooks
├── lib/                   # Utility functions
│   └── utils.ts          # Common utilities
├── public/               # Static assets
├── styles/              # Additional stylesheets
└── docs/               # Documentation files
```

## Development Workflow

### Branch Strategy
- `main` - Production-ready code
- `develop` - Integration branch for features
- `feature/*` - New features
- `bugfix/*` - Bug fixes
- `hotfix/*` - Critical production fixes

### Commit Convention
We follow conventional commits:
```
feat: add new document type
fix: resolve payment processing issue
docs: update API documentation
style: improve component styling
refactor: restructure form validation
test: add unit tests for document generation
```

### Pull Request Process
1. Fork the repository
2. Create a feature branch
3. Make your changes with tests
4. Run linting and tests
5. Submit a pull request with description
6. Address review feedback
7. Merge after approval

## Code Standards

### TypeScript Guidelines
- Use strict TypeScript configuration
- Define proper interfaces for all data structures
- Avoid `any` type - use proper typing
- Use type assertions carefully
- Document complex type definitions

Example:
```typescript
// Good
interface DocumentFormData {
  fullName: string
  email: string
  phone: string
  experience?: WorkExperience[]
}

interface WorkExperience {
  company: string
  position: string
  duration: string
  description: string
}

// Bad
const formData: any = { ... }
```

### React Component Guidelines
- Use functional components with hooks
- Implement proper error boundaries
- Follow component composition patterns
- Use proper prop typing with interfaces
- Implement loading and error states

Example:
```typescript
interface DocumentCardProps {
  title: string
  description: string
  price: number
  isSelected: boolean
  onSelect: () => void
}

export function DocumentCard({ 
  title, 
  description, 
  price, 
  isSelected, 
  onSelect 
}: DocumentCardProps) {
  return (
    <Card 
      className={`cursor-pointer ${isSelected ? 'ring-2 ring-blue-500' : ''}`}
      onClick={onSelect}
    >
      {/* Component content */}
    </Card>
  )
}
```

### CSS/Styling Guidelines
- Use Tailwind CSS utility classes
- Follow mobile-first responsive design
- Maintain consistent spacing using Tailwind scale
- Use CSS custom properties for theme variables
- Avoid inline styles except for dynamic values

### API Development Guidelines
- Use proper HTTP status codes
- Implement comprehensive error handling
- Validate all inputs
- Return consistent response formats
- Log errors for debugging

Example:
```typescript
export async function POST(req: NextRequest) {
  try {
    const { type, formData } = await req.json()
    
    // Validate inputs
    if (!type || !formData) {
      return NextResponse.json(
        { error: "Missing required parameters" }, 
        { status: 400 }
      )
    }
    
    // Process request
    const result = await processDocument(type, formData)
    
    return NextResponse.json(result)
  } catch (error) {
    console.error("API Error:", error)
    return NextResponse.json(
      { error: "Internal server error" }, 
      { status: 500 }
    )
  }
}
```

## Key Components Deep Dive

### Document Generation Flow

1. **User Selection** (`app/page.tsx`)
   - Document type selection
   - Price calculation
   - Navigation to style selection

2. **Style Selection** (`app/styles/page.tsx`)
   - Style preview and selection
   - Maximum style limit enforcement
   - Navigation to form

3. **Form Input** (`app/form/page.tsx`)
   - Dynamic form based on document types
   - Form validation with React Hook Form
   - Data persistence during navigation

4. **Payment Processing** (`app/checkout/page.tsx`)
   - Order review and confirmation
   - Stripe payment integration
   - Payment success handling

5. **Document Generation** (`app/generate/page.tsx`)
   - AI-powered content generation
   - Real-time progress updates
   - File download preparation

### AI Integration

The AI integration uses Google's Gemini model through the `@ai-sdk/google` package:

```typescript
import { generateText } from 'ai'
import { google } from '@ai-sdk/google'

const result = await generateText({
  model: google('gemini-1.5-pro'),
  system: systemPrompt,
  prompt: userPrompt,
  maxTokens: 3000,
  temperature: 0.7,
})
```

**Key considerations:**
- System prompts define the AI's role and output format
- User prompts contain the specific information
- Temperature controls creativity vs consistency
- Token limits prevent excessive API usage

### State Management

The application uses React's built-in state management:
- `useState` for component-level state
- `useSearchParams` for URL-based state persistence
- Form state managed by React Hook Form
- No global state management (Redux, Zustand) needed

### Error Handling Strategy

1. **API Level**: Comprehensive try-catch blocks with fallback responses
2. **Component Level**: Error boundaries for React errors
3. **User Experience**: Friendly error messages and recovery options
4. **Logging**: Console logging for development, structured logging for production

## Testing Strategy

### Unit Testing
```bash
npm run test
```

Currently, the project doesn't include comprehensive testing, but here's the recommended approach:

**Test Structure:**
```
__tests__/
├── components/
├── pages/
├── api/
└── utils/
```

**Testing Tools:**
- Jest for test runner
- React Testing Library for component testing
- MSW for API mocking
- Playwright for E2E testing

### Example Test
```typescript
// __tests__/components/DocumentCard.test.tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { DocumentCard } from '@/components/DocumentCard'

describe('DocumentCard', () => {
  it('renders document information correctly', () => {
    const props = {
      title: 'Resume',
      description: 'Professional resume',
      price: 5,
      isSelected: false,
      onSelect: jest.fn()
    }
    
    render(<DocumentCard {...props} />)
    
    expect(screen.getByText('Resume')).toBeInTheDocument()
    expect(screen.getByText('$5')).toBeInTheDocument()
  })
  
  it('calls onSelect when clicked', () => {
    const mockOnSelect = jest.fn()
    const props = {
      title: 'Resume',
      description: 'Professional resume', 
      price: 5,
      isSelected: false,
      onSelect: mockOnSelect
    }
    
    render(<DocumentCard {...props} />)
    fireEvent.click(screen.getByRole('button'))
    
    expect(mockOnSelect).toHaveBeenCalled()
  })
})
```

## Performance Optimization

### Frontend Performance
- **Code Splitting**: Automatic with Next.js App Router
- **Image Optimization**: Use Next.js Image component
- **Bundle Analysis**: Regular bundle size monitoring
- **Caching**: Proper caching headers for static assets

### API Performance  
- **Response Optimization**: Minimize response payload size
- **Caching**: Cache AI responses where appropriate
- **Rate Limiting**: Implement rate limiting for production
- **Database Optimization**: Optimize queries if database is added

### AI Generation Performance
- **Prompt Optimization**: Craft efficient prompts
- **Token Management**: Monitor and optimize token usage
- **Parallel Processing**: Generate variations concurrently
- **Error Recovery**: Quick fallback for AI failures

## Security Best Practices

### Environment Variables
- Never commit API keys to version control
- Use different keys for development/production
- Rotate keys regularly
- Store keys securely in deployment platform

### Input Validation
```typescript
import { z } from 'zod'

const DocumentSchema = z.object({
  type: z.enum(['resume', 'business-card', 'email-signature']),
  formData: z.object({
    fullName: z.string().min(1).max(100),
    email: z.string().email(),
    phone: z.string().min(1)
  }),
  style: z.enum(['modern', 'classic', 'creative', 'minimal', 'corporate', 'vibrant']),
  variation: z.number().min(1).max(3)
})

// Use in API route
const validatedData = DocumentSchema.parse(await req.json())
```

### Content Security
- Sanitize AI-generated HTML content
- Validate file outputs before serving
- Implement proper CORS policies
- Use HTTPS in production

## Debugging Guide

### Development Debugging
- Use browser dev tools for frontend issues
- Check Next.js console for API errors
- Enable verbose logging for AI API calls
- Use React Developer Tools extension

### Common Issues

**AI Generation Fails:**
```typescript
// Check API key configuration
if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
  console.error('Google AI API key not configured')
}

// Log API responses
console.log('AI Response:', result.text)
```

**Payment Processing Issues:**
```typescript
// Verify Stripe configuration
if (!process.env.STRIPE_SECRET_KEY) {
  console.error('Stripe secret key not configured')
}

// Log Stripe errors
catch (error) {
  console.error('Stripe error:', error.message)
}
```

### Logging Strategy
```typescript
// Development logging
if (process.env.NODE_ENV === 'development') {
  console.log('Debug info:', data)
}

// Production logging (implement structured logging)
logger.info('Document generated', { 
  type, 
  style, 
  variation,
  userId: 'anonymous'
})
```

## Deployment

### Environment Setup
```bash
# Production environment variables
GOOGLE_GENERATIVE_AI_API_KEY=prod_key_here
STRIPE_SECRET_KEY=sk_live_your_production_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_your_production_key
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

### Build Process
```bash
npm run build
npm run start
```

### Vercel Deployment
1. Connect GitHub repository to Vercel
2. Configure environment variables in Vercel dashboard
3. Deploy automatically on push to main branch

## Contributing Guidelines

### Getting Started
1. Read through this development guide
2. Set up your local development environment
3. Look for issues labeled "good first issue"
4. Join discussions in GitHub issues

### Code Review Process
- All code changes require review
- Ensure tests pass before requesting review
- Address feedback promptly
- Maintain code quality standards

### Documentation Updates
- Update relevant documentation with code changes
- Include examples for new features
- Maintain API documentation accuracy
- Update user guides for UI changes

## Resources

### Learning Resources
- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev)
- [TypeScript Handbook](https://www.typescriptlang.org/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)

### Tools and Extensions
- **VS Code Extensions:**
  - TypeScript and JavaScript Language Features
  - Tailwind CSS IntelliSense
  - ES7+ React/Redux/React-Native snippets
  - Prettier - Code formatter

### Community
- GitHub Issues for bug reports and feature requests
- GitHub Discussions for general questions
- Pull Requests for code contributions

This development guide should help you understand the codebase and contribute effectively to Pro Boost. For specific questions not covered here, please create an issue or discussion on GitHub.