# API Documentation

Pro Boost has 3 API endpoints for document generation, resume evaluation, and payment processing.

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
    "jobTitle": "Software Developer",
    "company": "Tech Corp",
    "department": "Engineering",
    // Resume only:
    "professionalSummary": "Experienced professional...",
    "experience": [{"company": "Company", "position": "Role", "duration": "2020-Present", "description": "..."}],
    "education": [{"institution": "University", "degree": "CS", "year": "2020"}],
    "skills": ["JavaScript", "React", "Node.js"]
  },
  "style": "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"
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
Creates Stripe payment intent (EUR currency).

```
POST /api/create-payment-intent
```

**Request:**
```json
{
  "amount": 500,
  "types": ["resume"],
  "styles": ["modern"],
  "formData": {}
}
```

**Response:**
```json
{
  "clientSecret": "pi_xxx_secret_xxx"
}
```

### 3. Evaluate Resume
Evaluates resume against multiple criteria using AI (file upload or text input).

```
POST /api/evaluate-resume
Content-Type: multipart/form-data
```

**Request (Form Data):**
```
resumeFile: File (PDF/DOC)        OR
resumeText: string                (one required)
jobDescription: string            (optional)
targetRole: string                (optional)
seniority: string                 (optional: "junior" | "mid" | "senior" | "lead")
```

**Example using file:**
```bash
curl -X POST http://localhost:3000/api/evaluate-resume \
  -F "resumeFile=@resume.pdf" \
  -F "jobDescription=Experienced software engineer" \
  -F "targetRole=Senior Developer" \
  -F "seniority=mid"
```

**Example using text:**
```bash
curl -X POST http://localhost:3000/api/evaluate-resume \
  -F "resumeText=John Doe\nSoftware Developer\n..." \
  -F "targetRole=Senior Developer"
```

**Response:**
```json
{
  "overallScore": 78,
  "criteria": [
    {
      "id": "format_readability",
      "label": "Formatting & Readability",
      "score": 8,
      "feedback": "Good layout with clear sections..."
    }
  ],
  "strengths": ["Clear structure", "Quantified results"],
  "improvements": ["Add metrics to achievements"],
  "quickWins": ["Improve ATS compatibility"],
  "atsTips": ["Use standard section headings"],
  "summary": "Overall assessment..."
}
```

## Error Responses

All endpoints return errors as:
```json
{
  "error": "Error message"
}
```

**Status codes:**
- `400` - Invalid request data
- `500` - Server error (missing API keys, external service failure)