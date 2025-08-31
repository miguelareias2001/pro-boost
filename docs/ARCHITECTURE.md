# Architecture Overview

This document provides a comprehensive overview of Pro Boost's system architecture, design patterns, and technical decisions.

## High-Level Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│                 │    │                 │    │                 │
│   Web Browser   │◄──►│   Next.js App   │◄──►│  External APIs  │
│                 │    │                 │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │                        │
                                │                        ├─ Google AI (Gemini)
                                │                        └─ Stripe
                                ▼
                       ┌─────────────────┐
                       │                 │
                       │   File System   │
                       │  (Temporary)    │
                       │                 │
                       └─────────────────┘
```

## System Components

### Frontend Layer

**Next.js 15 with App Router**
- **Server Components**: Default rendering strategy for better performance
- **Client Components**: Interactive components marked with "use client"
- **Route Handlers**: API endpoints using Next.js App Router conventions
- **Streaming**: Progressive rendering for better user experience

**Key Features:**
- Server-side rendering (SSR) for SEO and performance
- Static site generation (SSG) for static pages
- Client-side navigation for smooth user experience
- Automatic code splitting for optimal bundle sizes

### UI Architecture

**Component Hierarchy:**
```
App Layout (layout.tsx)
├── Home Page (page.tsx)
├── Styles Selection (/styles/page.tsx)
├── Form Input (/form/page.tsx)
├── Checkout (/checkout/page.tsx)
└── Generation (/generate/page.tsx)
```

**Design System:**
- **shadcn/ui**: Modern, accessible component library
- **Tailwind CSS**: Utility-first styling
- **Lucide Icons**: Consistent iconography
- **Custom Theme**: Dark/light mode support

### Backend Architecture

**API Layer Structure:**
```
/api
├── generate-document/route.ts     # AI document generation
└── create-payment-intent/route.ts # Payment processing
```

**Request Flow:**
1. Client sends request to API route
2. Route handler validates input data
3. External API calls (Google AI, Stripe)
4. Response processing and formatting
5. Return formatted response to client

### Data Flow Architecture

```
User Input → Form Validation → State Management → API Calls → AI Processing → File Generation → Download
     ↓              ↓                ↓              ↓              ↓               ↓            ↓
Navigation    Client-side      React State    Next.js API     Google AI      jsPDF       User Device
              validation       (useState)      Routes          Gemini         HTML
```

## Design Patterns

### Frontend Patterns

**1. Container/Presentational Pattern**
```typescript
// Container (Smart Component)
export default function DocumentSelectionPage() {
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])
  
  const handleTypeToggle = (type: string) => {
    // Business logic
  }
  
  return (
    <DocumentGrid 
      documents={documentOptions}
      selectedTypes={selectedTypes}
      onTypeToggle={handleTypeToggle}
    />
  )
}

// Presentational (Dumb Component)  
interface DocumentGridProps {
  documents: DocumentOption[]
  selectedTypes: string[]
  onTypeToggle: (type: string) => void
}

function DocumentGrid({ documents, selectedTypes, onTypeToggle }: DocumentGridProps) {
  // Pure rendering logic
  return <div>{/* Render documents */}</div>
}
```

**2. Compound Components Pattern**
```typescript
// Usage
<Card>
  <CardHeader>
    <CardTitle>Document Title</CardTitle>
  </CardHeader>
  <CardContent>
    <p>Content here</p>
  </CardContent>
</Card>
```

**3. Custom Hooks Pattern**
```typescript
function useDocumentGeneration() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const generateDocument = async (params: GenerationParams) => {
    setLoading(true)
    try {
      const result = await fetch('/api/generate-document', {
        method: 'POST',
        body: JSON.stringify(params)
      })
      return await result.json()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }
  
  return { generateDocument, loading, error }
}
```

### Backend Patterns

**1. Request/Response Pattern**
```typescript
export async function POST(req: NextRequest) {
  try {
    // 1. Parse and validate request
    const { type, formData, style, variation } = await req.json()
    
    // 2. Process business logic
    const result = await processDocument(type, formData, style, variation)
    
    // 3. Return structured response
    return NextResponse.json({
      content: result.content,
      type,
      style,
      variation
    })
  } catch (error) {
    // 4. Error handling
    return NextResponse.json(
      { error: error.message }, 
      { status: 500 }
    )
  }
}
```

**2. Factory Pattern for Document Generation**
```typescript
class DocumentFactory {
  static createPrompt(type: DocumentType, formData: FormData, style: Style): string {
    switch (type) {
      case 'resume':
        return new ResumePromptBuilder(formData, style).build()
      case 'business-card':
        return new BusinessCardPromptBuilder(formData, style).build()
      case 'email-signature':
        return new EmailSignaturePromptBuilder(formData, style).build()
      default:
        throw new Error('Invalid document type')
    }
  }
}
```

## Data Models

### Core Interfaces

```typescript
// Document Types
type DocumentType = 'resume' | 'business-card' | 'email-signature'
type Style = 'modern' | 'classic' | 'creative' | 'minimal' | 'corporate' | 'vibrant'
type Variation = 1 | 2 | 3

// Form Data Structure
interface FormData {
  // Personal Information
  fullName: string
  email: string
  phone: string
  address: string
  website?: string
  linkedin?: string
  
  // Resume Fields
  professionalSummary?: string
  experience?: WorkExperience[]
  education?: Education[]
  skills?: string[]
  
  // Business Card Fields
  jobTitle?: string
  company?: string
  
  // Email Signature Fields  
  department?: string
}

interface WorkExperience {
  company: string
  position: string
  duration: string
  description: string
}

interface Education {
  institution: string
  degree: string
  year: string
}

// Generation Request/Response
interface GenerationRequest {
  type: DocumentType
  formData: FormData
  style: Style
  variation: Variation
}

interface GenerationResponse {
  content: string
  type: DocumentType
  style: Style
  variation: Variation
}
```

### State Management

**Local Component State:**
- Form inputs and validation
- UI interactions (selections, loading states)
- Temporary data during user flow

**URL State:**  
- Selected document types
- Selected styles
- Navigation state

**Session State:**
- User form data persisted during checkout flow
- Payment processing state

## Security Architecture

### Client-Side Security
- Input validation using Zod schemas
- XSS prevention through React's built-in escaping
- CSRF protection via Next.js security headers
- Content Security Policy (CSP) headers

### Server-Side Security
- Environment variable protection for API keys
- Request validation and sanitization
- Rate limiting (to be implemented)
- HTTPS enforcement in production

### API Security
```typescript
// Input validation example
const GenerationSchema = z.object({
  type: z.enum(['resume', 'business-card', 'email-signature']),
  formData: z.object({
    fullName: z.string().min(1).max(100),
    email: z.string().email()
  }),
  style: z.enum(['modern', 'classic', 'creative', 'minimal', 'corporate', 'vibrant']),
  variation: z.number().min(1).max(3)
})
```

### Data Privacy
- No persistent storage of user data
- Temporary processing of personal information
- Secure transmission via HTTPS
- Third-party data handling via Stripe and Google AI

## Performance Architecture

### Frontend Performance

**Optimization Strategies:**
- Code splitting with Next.js automatic bundling
- Image optimization using Next.js Image component
- CSS optimization with Tailwind CSS purging
- JavaScript minification and compression

**Rendering Strategy:**
```typescript
// Server Components (default)
export default function StaticContent() {
  return <div>Server-rendered content</div>
}

// Client Components (interactive)
'use client'
export default function InteractiveForm() {
  const [state, setState] = useState()
  return <form>Interactive form</form>
}
```

### Backend Performance

**API Optimization:**
- Efficient prompt construction for AI calls
- Response streaming for large content
- Proper HTTP caching headers
- Error handling with fallback responses

**AI Integration Optimization:**
```typescript
// Optimized AI parameters
const result = await generateText({
  model: google('gemini-1.5-pro'),
  prompt: optimizedPrompt,
  maxTokens: 3000,        // Limit token usage
  temperature: 0.7,       // Balance creativity/consistency
})
```

## Scalability Considerations

### Current Architecture Limitations
- Single-server deployment (serverless functions)
- No persistent data storage
- In-memory processing only
- Limited concurrent user support

### Scalability Improvements
1. **Database Layer**: Add persistent storage for user data and generated content
2. **Caching Layer**: Implement Redis for API response caching
3. **Queue System**: Background job processing for document generation
4. **CDN**: Content delivery network for static assets
5. **Load Balancing**: Multiple server instances for high availability

### Recommended Architecture for Scale
```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   CDN       │    │  Load       │    │  Next.js    │    │  Queue      │
│  (Static)   │◄──►│  Balancer   │◄──►│  Servers    │◄──►│  System     │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
                                              │                    │
                                              ▼                    ▼
                                    ┌─────────────┐    ┌─────────────┐
                                    │  Database   │    │  Background │
                                    │  (Users,    │    │  Workers    │
                                    │  Documents) │    │             │
                                    └─────────────┘    └─────────────┘
```

## Integration Architecture

### External API Integration

**Google AI Integration:**
```typescript
// Abstraction layer for AI service
class AIService {
  async generateContent(prompt: string, options: GenerationOptions): Promise<string> {
    const result = await generateText({
      model: google('gemini-1.5-pro'),
      prompt,
      ...options
    })
    return this.cleanContent(result.text)
  }
  
  private cleanContent(content: string): string {
    // Content cleaning and validation logic
    return content.replace(/```html\n?/g, '').replace(/```\n?/g, '')
  }
}
```

**Stripe Integration:**
```typescript
// Payment service abstraction
class PaymentService {
  async createPaymentIntent(amount: number, metadata: any): Promise<string> {
    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd',
      metadata
    })
    return paymentIntent.client_secret
  }
}
```

### File Processing Architecture

**Document Generation Pipeline:**
```typescript
class DocumentProcessor {
  async processDocument(request: GenerationRequest): Promise<ProcessedDocument> {
    // 1. Generate content via AI
    const content = await this.aiService.generateContent(prompt, options)
    
    // 2. Clean and validate HTML
    const cleanContent = this.htmlCleaner.clean(content)
    
    // 3. Convert to final format (PDF for resumes)
    const finalContent = await this.formatConverter.convert(cleanContent, request.type)
    
    return {
      content: finalContent,
      type: request.type,
      style: request.style,
      variation: request.variation
    }
  }
}
```

## Deployment Architecture

### Development Environment
```
Local Machine
├── Next.js Dev Server (localhost:3000)
├── Hot Module Replacement
├── Local API endpoints
└── Test API keys
```

### Production Environment (Vercel)
```
Vercel Platform
├── Edge Network (CDN)
├── Serverless Functions
├── Environment Variables
├── Automatic HTTPS
└── Production API keys
```

## Error Handling Architecture

### Error Boundaries
```typescript
// React Error Boundary
class DocumentErrorBoundary extends Component {
  state = { hasError: false, error: null }
  
  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }
  
  componentDidCatch(error, errorInfo) {
    console.error('Document generation error:', error, errorInfo)
  }
  
  render() {
    if (this.state.hasError) {
      return <ErrorFallback error={this.state.error} />
    }
    return this.props.children
  }
}
```

### API Error Handling
```typescript
// Centralized error handling
class ErrorHandler {
  static handleAPIError(error: unknown): NextResponse {
    console.error('API Error:', error)
    
    if (error instanceof ValidationError) {
      return NextResponse.json(
        { error: 'Invalid input data' }, 
        { status: 400 }
      )
    }
    
    if (error instanceof AIServiceError) {
      return this.createFallbackResponse()
    }
    
    return NextResponse.json(
      { error: 'Internal server error' }, 
      { status: 500 }
    )
  }
}
```

## Future Architecture Considerations

### Microservices Evolution
As the application grows, consider splitting into microservices:
- **Document Generation Service**: AI-powered content creation
- **Payment Service**: Stripe integration and billing
- **User Management Service**: Authentication and user data
- **File Storage Service**: Document storage and retrieval

### AI Model Management
- Model versioning and rollback capabilities
- A/B testing different AI models
- Custom fine-tuned models for specific document types
- Local AI model deployment for sensitive data

### Real-time Features
- WebSocket integration for real-time generation updates
- Collaborative document editing
- Live preview during form filling
- Real-time user feedback and rating system

This architecture overview provides a comprehensive understanding of Pro Boost's current design and future scaling considerations. The modular architecture allows for incremental improvements and scaling as the user base grows.