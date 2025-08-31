# API Documentation

Pro Boost has 2 API endpoints for document generation and payment processing.

## Base URL
```
Development: http://localhost:3000/api
Production: https://your-domain.com/api
```

## Endpoints

### 1. Generate Document
Generates documents using Google Gemini AI.

```
POST /api/generate-document
```

**Request:**
```json
{
  "type": "resume" | "business-card" | "email-signature",
  "formData": {
    "fullName": "John Doe",
    "email": "john@example.com",
    "phone": "+1 (555) 123-4567",
    "address": "New York, NY",
    "website": "https://johndoe.com",
    "linkedin": "https://linkedin.com/in/johndoe",
    
    // Resume-specific (if type === "resume")
    "professionalSummary": "Experienced professional...",
    "experience": [
      {
        "company": "Tech Corp",
        "position": "Software Developer",
        "duration": "2020-Present",
        "description": "Developed applications..."
      }
    ],
    "education": [
      {
        "institution": "University Name",
        "degree": "Computer Science",
        "year": "2020"
      }
    ],
    "skills": ["JavaScript", "React", "Node.js"],
    
    // Business Card/Email Signature (if applicable)
    "jobTitle": "Software Developer",
    "company": "Tech Corp",
    "department": "Engineering"
  },
  "style": "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant",
  "variation": 1 | 2 | 3
}
```

**Response:**
```json
{
  "content": "<html>...</html>",
  "type": "resume",
  "style": "modern", 
  "variation": 1
}
```

### 2. Create Payment Intent
Creates Stripe payment intent for document orders.

```
POST /api/create-payment-intent
```

**Request:**
```json
{
  "amount": 500,  // Amount in cents
  "types": ["resume", "business-card"],
  "styles": ["modern", "classic"],
  "formData": { /* user form data */ }
}
```

**Response:**
```json
{
  "clientSecret": "pi_xxx_secret_xxx"
}
```

## Integration Example

```javascript
// Generate a document
const response = await fetch('/api/generate-document', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    type: 'resume',
    formData: userData,
    style: 'modern',
    variation: 1
  })
})

const document = await response.json()
// document.content contains the generated HTML
```

## Error Responses

Both endpoints return error responses in this format:
```json
{
  "error": "Error message description"
}
```

Common error status codes:
- `400` - Invalid request data
- `500` - Server error (API key issues, external service problems)