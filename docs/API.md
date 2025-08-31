# API Documentation

This document provides comprehensive information about Pro Boost's API endpoints, request/response formats, and integration details.

## Base URL

```
Development: http://localhost:3000/api
Production: https://your-domain.com/api
```

## Authentication

Currently, the API doesn't require authentication for basic document generation. However, it does require:
- Valid Google AI API key (server-side configuration)
- Valid Stripe API keys for payment processing

## Rate Limiting

- No explicit rate limiting is currently implemented
- Google AI API has its own rate limits and quotas
- Stripe has rate limits for payment processing

## Content-Type

All API requests should use:
```
Content-Type: application/json
```

## API Endpoints

### 1. Generate Document

Generates a professional document using AI based on provided parameters.

#### Endpoint
```
POST /api/generate-document
```

#### Request Body

```typescript
{
  type: "resume" | "business-card" | "email-signature",
  formData: {
    // Personal Information (required for all types)
    fullName: string,
    email: string, 
    phone: string,
    address: string,
    website?: string,
    linkedin?: string,
    
    // Resume-specific fields (required if type === "resume")
    professionalSummary?: string,
    experience?: Array<{
      company: string,
      position: string,
      duration: string,
      description: string
    }>,
    education?: Array<{
      institution: string,
      degree: string,
      year: string
    }>,
    skills?: string[],
    
    // Business Card specific (required if type === "business-card")
    jobTitle?: string,
    company?: string,
    
    // Email Signature specific (required if type === "email-signature")
    department?: string
  },
  style: "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant",
  variation: 1 | 2 | 3
}
```

#### Example Request

```json
{
  "type": "resume",
  "formData": {
    "fullName": "John Doe",
    "email": "john.doe@example.com",
    "phone": "+1 (555) 123-4567",
    "address": "New York, NY",
    "website": "https://johndoe.com",
    "linkedin": "https://linkedin.com/in/johndoe",
    "professionalSummary": "Experienced software engineer with 5 years of experience",
    "experience": [
      {
        "company": "Tech Corp",
        "position": "Senior Developer",
        "duration": "Jan 2020 - Present", 
        "description": "Led development of web applications using React and Node.js"
      }
    ],
    "education": [
      {
        "institution": "University of Technology",
        "degree": "Bachelor of Computer Science",
        "year": "2019"
      }
    ],
    "skills": ["JavaScript", "React", "Node.js", "Python"]
  },
  "style": "modern",
  "variation": 1
}
```

#### Success Response

```typescript
{
  content: string,    // Generated HTML content
  type: string,       // Document type that was generated
  style: string,      // Style that was applied
  variation: number   // Variation number
}
```

#### Example Success Response

```json
{
  "content": "<!DOCTYPE html><html lang=\"en\"><head>...</head><body>...</body></html>",
  "type": "resume",
  "style": "modern",
  "variation": 1
}
```

#### Error Response

```typescript
{
  content: string,    // Fallback HTML content
  error: string       // Error message
}
```

#### Example Error Response

```json
{
  "content": "<!DOCTYPE html>...<div class=\"error\">Generation Error</div>...",
  "error": "Google API key not configured"
}
```

#### Status Codes

- `200` - Success
- `400` - Invalid document type or malformed request
- `500` - Server error (API key issues, AI service errors)

---

### 2. Create Payment Intent

Creates a Stripe Payment Intent for processing payments.

#### Endpoint
```
POST /api/create-payment-intent
```

#### Request Body

```typescript
{
  amount: number,        // Total amount in cents (e.g., 500 for $5.00)
  types: string[],       // Array of selected document types
  styles: string[],      // Array of selected styles
  formData: {
    fullName: string,
    email: string,
    // ... other form data
  }
}
```

#### Example Request

```json
{
  "amount": 900,
  "types": ["resume", "business-card"],
  "styles": ["modern", "classic"], 
  "formData": {
    "fullName": "John Doe",
    "email": "john.doe@example.com",
    "phone": "+1 (555) 123-4567"
  }
}
```

#### Success Response

```typescript
{
  clientSecret: string  // Stripe client secret for completing payment
}
```

#### Example Success Response

```json
{
  "clientSecret": "pi_1234567890_secret_abc123"
}
```

#### Error Response

```typescript
{
  error: string  // Error message
}
```

#### Status Codes

- `200` - Success
- `500` - Server error (Stripe API issues, configuration errors)

## Request/Response Details

### Document Types

| Type | Description | Output Format | Price |
|------|-------------|---------------|--------|
| `resume` | Professional resume | HTML (convertible to PDF) | $5 |
| `business-card` | Business card design | HTML with inline CSS | $2 |
| `email-signature` | Email signature | HTML with inline CSS | $2 |

### Styles

| Style | Description | Best For |
|-------|-------------|----------|
| `modern` | Clean, contemporary design | Tech, startups, creative industries |
| `classic` | Traditional, professional layout | Finance, law, corporate |
| `creative` | Unique, eye-catching design | Marketing, design, arts |
| `minimal` | Simple, elegant formatting | All industries, clean aesthetic |
| `corporate` | Business-focused styling | Large corporations, consulting |
| `vibrant` | Bold, colorful design | Creative fields, personal branding |

### Variations

Each style can generate 3 unique variations (1, 2, 3):
- Same core information and styling approach
- Different layout arrangements
- Unique design elements and formatting
- Varied color schemes within the style theme

## Error Handling

### Common Error Scenarios

#### Invalid Document Type
```json
{
  "error": "Invalid document type",
  "status": 400
}
```

#### Missing API Key
```json
{
  "content": "<!DOCTYPE html>...<div class=\"error\">Generation Error</div>...",
  "error": "Google API key not configured"
}
```

#### AI Generation Failure
```json
{
  "content": "<!DOCTYPE html>...<div class=\"error\">Unable to generate document content</div>...",
  "error": "AI service temporarily unavailable"
}
```

#### Payment Processing Error
```json
{
  "error": "Payment processing error"
}
```

### Error Recovery

The API provides graceful error handling:

1. **Fallback Content**: When document generation fails, a styled error page is returned
2. **Detailed Errors**: Error messages provide specific information for debugging
3. **Consistent Format**: Error responses maintain the same structure as success responses

## Rate Limits and Quotas

### Google AI API Limits
- Requests per minute: Varies by plan
- Monthly quota: Varies by plan
- Token limits: 3000 tokens per request (configured in the API)

### Stripe Limits  
- Test mode: 25 requests per second
- Live mode: 100 requests per second per account

## Integration Examples

### JavaScript/TypeScript Client

```typescript
class ProBoostClient {
  constructor(private baseUrl: string) {}
  
  async generateDocument(
    type: string, 
    formData: any, 
    style: string, 
    variation: number
  ) {
    const response = await fetch(`${this.baseUrl}/api/generate-document`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ type, formData, style, variation })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  }
  
  async createPaymentIntent(amount: number, types: string[], styles: string[], formData: any) {
    const response = await fetch(`${this.baseUrl}/api/create-payment-intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ amount, types, styles, formData })
    });
    
    return await response.json();
  }
}

// Usage
const client = new ProBoostClient('http://localhost:3000');
const result = await client.generateDocument('resume', formData, 'modern', 1);
```

### Python Client

```python
import requests
import json

class ProBoostClient:
    def __init__(self, base_url):
        self.base_url = base_url
    
    def generate_document(self, doc_type, form_data, style, variation):
        url = f"{self.base_url}/api/generate-document"
        payload = {
            "type": doc_type,
            "formData": form_data,
            "style": style,
            "variation": variation
        }
        
        response = requests.post(
            url,
            headers={"Content-Type": "application/json"},
            data=json.dumps(payload)
        )
        
        response.raise_for_status()
        return response.json()

# Usage
client = ProBoostClient("http://localhost:3000")
result = client.generate_document("resume", form_data, "modern", 1)
```

### cURL Examples

**Generate Document:**
```bash
curl -X POST http://localhost:3000/api/generate-document \
  -H "Content-Type: application/json" \
  -d '{
    "type": "business-card",
    "formData": {
      "fullName": "Jane Smith",
      "email": "jane@example.com",
      "phone": "+1 (555) 987-6543",
      "jobTitle": "Marketing Manager",
      "company": "Creative Corp"
    },
    "style": "creative",
    "variation": 2
  }'
```

**Create Payment Intent:**
```bash  
curl -X POST http://localhost:3000/api/create-payment-intent \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 400,
    "types": ["business-card", "email-signature"],
    "styles": ["modern", "minimal"],
    "formData": {
      "fullName": "Jane Smith",
      "email": "jane@example.com"
    }
  }'
```

## Security Considerations

### API Keys
- Google AI API key should be stored securely in environment variables
- Never expose API keys in client-side code
- Rotate keys periodically for security

### Input Validation
- All user inputs should be sanitized
- Validate document types, styles, and variations
- Check required fields based on document type

### Data Privacy
- User form data is not stored persistently
- Generated content is not cached long-term
- Stripe handles payment data securely

## Testing

### Test Endpoints

Use test API keys for development:
- Google AI: Use a valid test API key
- Stripe: Use test keys (pk_test_*, sk_test_*)

### Mock Responses

For testing without API calls, you can mock the responses:

```typescript
// Mock successful generation
const mockSuccess = {
  content: "<html>Mock generated content</html>",
  type: "resume", 
  style: "modern",
  variation: 1
};

// Mock error response
const mockError = {
  content: "<html><div class='error'>Mock error</div></html>",
  error: "Mock API error"
};
```

## Changelog

### Version 1.0.0
- Initial API release
- Document generation endpoint
- Payment intent creation
- Support for 3 document types and 6 styles
- Integration with Google Gemini AI and Stripe

## Support

For API support:
- Review error messages in responses
- Check server logs for detailed error information
- Verify API key configuration
- Test with minimal request data
- Contact support with specific error messages and request details