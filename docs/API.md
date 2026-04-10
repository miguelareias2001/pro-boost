# API Reference

Complete reference for all 9 API endpoints in Pro Boost — AI Resume Optimizer.

## Base URL

```
Development: http://localhost:3000/api
Production:  https://your-domain.com/api
```

## Authentication

Endpoints use one or more of these auth mechanisms:

| Method | Description |
|--------|-------------|
| **Credit Cookie** | HttpOnly cookie (`__Host-credit-token`) containing a signed JWT with credit claims |
| **Bearer Token** | `Authorization: Bearer <jwt>` header — alternative to cookie for API clients |
| **CSRF Token** | Double-submit cookie pattern — required for mutating endpoints via browser |
| **Stripe Signature** | `Stripe-Signature` header — verifies webhook authenticity |
| **CRON Secret** | `Authorization: Bearer <CRON_SECRET>` — for scheduled cleanup endpoint |

## Endpoints

---

### 1. Generate Document

Generate an AI-improved resume using Together AI.

```
POST /api/generate-document
```

**Authentication:** Credit cookie or Bearer token.

**Request:**
```json
{
  "type": "resume",
  "formData": {
    "fullName": "Jane Smith",
    "email": "jane@example.com",
    "phone": "+1 (555) 123-4567",
    "address": "Berlin, Germany",
    "website": "https://janesmith.dev",
    "linkedin": "https://linkedin.com/in/janesmith",
    "jobTitle": "Senior Software Engineer",
    "company": "Tech Corp",
    "department": "Engineering",
    "professionalSummary": "Experienced engineer with 8+ years...",
    "experience": [
      {
        "company": "Tech Corp",
        "position": "Senior Engineer",
        "duration": "2020–Present",
        "description": "Led team of 5 engineers..."
      }
    ],
    "education": [
      {
        "institution": "TU Berlin",
        "degree": "M.Sc. Computer Science",
        "year": "2018"
      }
    ],
    "skills": ["TypeScript", "React", "Node.js", "PostgreSQL"]
  },
  "style": "modern",
  "evaluationContext": "..."
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `type` | `"resume"` | Yes | Document type (only `"resume"` supported) |
| `formData` | object | Yes | Personal and professional information |
| `style` | string | Yes | Template style: `modern`, `classic`, `creative`, `minimal`, `corporate`, `vibrant` |
| `evaluationContext` | string | No | Evaluation feedback to guide improvement |

**Response (200):**
```json
{
  "content": "<html>...</html>",
  "type": "resume",
  "style": "modern",
  "variation": 1
}
```

**Error Responses:**

| Status | Code | When |
|--------|------|------|
| 400 | `INVALID_REQUEST` | Missing required fields or invalid `type` |
| 401 | `UNAUTHORIZED` | No valid credit token provided |
| 402 | `INSUFFICIENT_CREDITS` | No credits remaining |
| 429 | `RATE_LIMITED` | Too many requests |
| 502 | `AI_ERROR` | Together AI request failed |
| 503 | `SERVICE_UNAVAILABLE` | AI service unavailable |

---

### 2. Create Payment Intent

Create a Stripe PaymentIntent for purchasing a credit pack. Protected by Cloudflare Turnstile CAPTCHA verification and rate limiting.

```
POST /api/create-payment-intent
```

**Authentication:** None (public checkout endpoint). Protected by Turnstile CAPTCHA and rate limiting.

**Request:**
```json
{
  "packId": "standard",
  "email": "user@example.com",
  "fullName": "Jane Smith"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `packId` | string | Yes | Credit pack ID: `trial`, `starter`, `standard`, `professional` |
| `email` | string | Yes | Customer email address |
| `fullName` | string | Yes | Customer full name |

**Rate Limits:**
- 5 requests/minute per IP address
- 3 requests/5 minutes per email address
- 100 requests/minute globally

**Response (200):**
```json
{
  "clientSecret": "pi_xxx_secret_xxx",
  "paymentIntentId": "pi_xxxxxxxxxxxxx"
}
```

**Error Responses:**

| Status | Code | When |
|--------|------|------|
| 400 | `INVALID_REQUEST` | Missing fields, invalid pack ID, or invalid email |
| 403 | `CAPTCHA_FAILED` | Turnstile verification failed |
| 429 | `RATE_LIMITED` | Rate limit exceeded (includes `Retry-After` header) |
| 500 | `STRIPE_ERROR` | Stripe API error |

---

### 3. Evaluate Resume

Evaluate a resume against 10 weighted criteria using Together AI. Consumes 1 credit.

```
POST /api/evaluate-resume
Content-Type: multipart/form-data
```

**Authentication:** Credit cookie or Bearer token. Requires 1 available credit.

**Request (FormData):**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `resumeFile` | File (PDF) | Conditional | PDF resume file (required if `resumeText` not provided) |
| `resumeText` | string | Conditional | Plain text resume content (required if `resumeFile` not provided) |
| `targetRole` | string | No | Target job role for tailored evaluation |
| `seniority` | string | No | Seniority level: `junior`, `mid`, `senior`, `lead` |
| `jobDescription` | string | No | Target job description for ATS matching |

**Example — file upload:**
```bash
curl -X POST http://localhost:3000/api/evaluate-resume \
  -H "Authorization: Bearer <jwt>" \
  -F "resumeFile=@resume.pdf" \
  -F "targetRole=Senior Developer" \
  -F "seniority=senior" \
  -F "jobDescription=We are looking for..."
```

**Example — text input:**
```bash
curl -X POST http://localhost:3000/api/evaluate-resume \
  -H "Authorization: Bearer <jwt>" \
  -F "resumeText=Jane Smith\nSenior Software Engineer\n..." \
  -F "targetRole=Senior Developer"
```

**Response (200):**
```json
{
  "overallScore": 78,
  "readinessLevel": "good",
  "criteria": [
    {
      "id": "format_readability",
      "label": "Formatting & Readability",
      "score": 8,
      "weight": 0.10,
      "feedback": "Clean layout with consistent spacing..."
    },
    {
      "id": "structure_sections",
      "label": "Structure & Sections",
      "score": 7,
      "weight": 0.10,
      "feedback": "Well-organized sections but missing certifications..."
    }
  ],
  "strengths": ["Clear quantified achievements", "Strong technical skills section"],
  "improvements": ["Add metrics to recent experience descriptions", "Include a summary statement"],
  "quickWins": ["Use standard section headings for ATS", "Add LinkedIn URL to header"],
  "atsTips": ["Avoid tables and graphics", "Use standard section titles"],
  "summary": "Your resume demonstrates strong technical content...",
  "creditToken": "<updated-jwt>"
}
```

The response includes an updated `creditToken` reflecting the consumed credit.

**Error Responses:**

| Status | Code | When |
|--------|------|------|
| 400 | `INVALID_REQUEST` | Neither file nor text provided, or unsupported file type |
| 401 | `UNAUTHORIZED` | No valid credit token |
| 402 | `INSUFFICIENT_CREDITS` | No credits remaining |
| 413 | `FILE_TOO_LARGE` | PDF exceeds size limit |
| 422 | `UNPROCESSABLE_CONTENT` | Could not extract text from PDF |
| 429 | `RATE_LIMITED` | Rate limit exceeded |
| 502 | `AI_ERROR` | Together AI evaluation failed |

---

### 4. Confirm Credits

Mint a credit JWT after a successful Stripe payment. Implements an atomic 3-phase claim process to prevent double-minting.

```
POST /api/credits/confirm
```

**Authentication:** None (public — called after payment).

**Request:**
```json
{
  "paymentIntentId": "pi_xxxxxxxxxxxxx"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `paymentIntentId` | string | Yes | Stripe PaymentIntent ID from completed payment |

**Response (200):**
```json
{
  "success": true,
  "credits": 10,
  "message": "Credits confirmed successfully"
}
```

Sets an HttpOnly `__Host-credit-token` cookie on the response.

**Error Responses:**

| Status | Code | When |
|--------|------|------|
| 400 | `INVALID_REQUEST` | Missing or malformed `paymentIntentId` |
| 404 | `PAYMENT_NOT_FOUND` | PaymentIntent does not exist |
| 409 | `ALREADY_CLAIMED` | Credits for this payment already claimed |
| 500 | `STRIPE_ERROR` | Stripe API error |

---

### 5. Recover Credits

Recover lost credits by providing email and payment ID. Used when the browser closed before credit confirmation completed.

```
POST /api/credits/recover
```

**Authentication:** None (public recovery endpoint).

**Request:**
```json
{
  "email": "user@example.com",
  "paymentIntentId": "pi_xxxxxxxxxxxxx"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `email` | string | Yes | Email used during purchase |
| `paymentIntentId` | string | Yes | Stripe PaymentIntent ID |

**Response (200):**
```json
{
  "success": true,
  "credits": 10,
  "message": "Credits recovered successfully"
}
```

**Error Responses:**

| Status | Code | When |
|--------|------|------|
| 400 | `INVALID_REQUEST` | Missing fields or invalid email |
| 404 | `NOT_FOUND` | No matching payment found |
| 409 | `ALREADY_CLAIMED` | Credits already claimed |
| 429 | `RATE_LIMITED` | Too many recovery attempts |

---

### 6. Credit Balance

Retrieve the current credit balance for the authenticated user.

```
GET /api/credits/balance
```

**Authentication:** Credit cookie or Bearer token.

**Request:** No body required.

**Response (200):**
```json
{
  "total": 10,
  "used": 3,
  "remaining": 7
}
```

**Error Responses:**

| Status | Code | When |
|--------|------|------|
| 401 | `UNAUTHORIZED` | No valid credit token |

---

### 7. Stripe Webhook

Handle Stripe webhook events. Currently processes `payment_intent.succeeded` to auto-mint credits when a payment completes.

```
POST /api/webhooks/stripe
```

**Authentication:** Stripe signature verification via `Stripe-Signature` header.

**Request:** Raw Stripe webhook body (do not parse as JSON — signature verification requires raw body).

**Supported Events:**

| Event | Action |
|-------|--------|
| `payment_intent.succeeded` | Auto-mints credits and stores metadata in Stripe |

**Response (200):**
```json
{
  "received": true
}
```

**Error Responses:**

| Status | Code | When |
|--------|------|------|
| 400 | `INVALID_SIGNATURE` | Webhook signature verification failed |
| 500 | `WEBHOOK_ERROR` | Error processing the event |

---

### 8. CSRF Token

Issue a new CSRF token and set the corresponding cookie for double-submit pattern.

```
GET /api/csrf-token
```

**Authentication:** None (public).

**Request:** No body required.

**Response (200):**
```json
{
  "csrfToken": "a1b2c3d4..."
}
```

Also sets a `__Host-csrf` HttpOnly cookie.

---

### 9. Cleanup Payment Intents (Cron)

Cancel abandoned Stripe PaymentIntents older than 1 hour. Called by Vercel Cron (hourly) or manually.

```
GET /api/cron/cleanup-payment-intents
```

**Authentication:** Bearer token using `CRON_SECRET` environment variable.

**Request:** No body required.

**Response (200):**
```json
{
  "cancelled": 3,
  "message": "Cleanup complete"
}
```

**Error Responses:**

| Status | Code | When |
|--------|------|------|
| 401 | `UNAUTHORIZED` | Missing or invalid `CRON_SECRET` |
| 500 | `CRON_ERROR` | Stripe API error during cleanup |

---

## Rate Limits Summary

| Endpoint | Limit | Scope |
|----------|-------|-------|
| `POST /api/create-payment-intent` | 5/min, 3/5min per email, 100/min global | IP + email + global |
| `POST /api/credits/confirm` | 10/min, 5/hr | IP |
| `POST /api/credits/recover` | 10/min, 5/hr | IP |
| `POST /api/evaluate-resume` | Standard API rate limits | Credit token |
| `POST /api/generate-document` | Standard API rate limits | Credit token |

## Error Response Format

All errors follow a consistent structure:

```json
{
  "error": "Human-readable error message",
  "code": "ERROR_CODE"
}
```

Common HTTP status codes used across endpoints:

| Status | Meaning |
|--------|---------|
| 400 | Invalid request — missing or malformed parameters |
| 401 | Unauthorized — missing or invalid credit token |
| 402 | Payment required — no credits remaining |
| 403 | Forbidden — CAPTCHA verification failed or access denied |
| 404 | Not found — resource does not exist |
| 409 | Conflict — resource already claimed or exists |
| 413 | Payload too large — file exceeds size limit |
| 422 | Unprocessable content — could not extract text from file |
| 429 | Too many requests — rate limit exceeded (see `Retry-After` header) |
| 500 | Internal server error — unexpected failure |
| 502 | Bad gateway — upstream AI service error |
| 503 | Service unavailable — AI service temporarily unavailable |
