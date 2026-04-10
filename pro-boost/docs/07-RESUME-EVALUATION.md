# Domain 7: Resume Evaluation

## Overview

Resume evaluation is the **core feature** of Pro Boost — not a bonus or upsell. It is included in every credit pack purchase. Each credit provides one evaluation plus one improved resume generation. Users submit their resume (PDF upload or text paste), and Together AI (Qwen/Qwen3.5-9B) analyzes it against 10 weighted criteria with detailed feedback.

**This is not a separate €3.99 purchase.** Evaluation is part of the credit system.

## Key Files

| File | Purpose |
|------|---------|
| `app/evaluate/page.tsx` | Evaluation UI — file upload, text input, results display |
| `app/api/evaluate-resume/route.ts` | AI evaluation API (466 lines) |
| `lib/together-client.ts` | Together AI client, model config |
| `lib/extract-text.ts` | PDF-to-text extraction for uploaded files |
| `lib/evaluate/summary.ts` | Saves/loads evaluation summary to localStorage |
| `components/evaluate/ScoreOverview.tsx` | Animated circular score with ATS and role alignment (288 lines) |
| `components/evaluate/RadarChart.tsx` | recharts radar visualization of criteria (102 lines) |
| `lib/types.ts` | `EvaluateResumeRequest`, `EnhancedEvaluateResumeResponse`, `EvaluationCriterion` |

## AI Provider

- **Provider**: Together AI (`together-ai` SDK)
- **Model**: `Qwen/Qwen3.5-9B` (configurable via `TOGETHER_MODEL_EVALUATION`)
- **Reasoning disabled**: Qwen3.5 hybrid thinking mode is turned off for structured JSON output
- **Timeout**: 180s per attempt, max 1 retry
- **Max tokens**: 8192

## Evaluation Criteria (10, NOT 8)

Each criterion has an `id`, `label`, `description`, and `weight`. Weights are normalized to sum to 100%.

| # | ID | Label | Weight |
|---|-----|-------|--------|
| 1 | `format_readability` | Formatting & Readability | 10 |
| 2 | `structure_sections` | Structure & Sections | 10 |
| 3 | `achievement_impact` | Achievement Orientation | 12 |
| 4 | `quantification_metrics` | Quantification & Metrics | 10 |
| 5 | `skills_relevance` | Skills Relevance & Keywords | 12 |
| 6 | `tailoring` | Tailoring to Target Role | 10 |
| 7 | `ats_optimization` | ATS Optimization | 8 |
| 8 | `clarity_conciseness` | Clarity & Conciseness | 10 |
| 9 | `consistency_grammar` | Consistency & Grammar | 9 |
| 10 | `professional_brand` | Professional Branding | 9 |

**Total raw weight: 100** (weights are normalized if they don't sum exactly to 100).

## Scoring System

### Criterion Scores

Each criterion is scored 0–10 (not 0–100). Each criterion also provides 2–3 sub-dimensions with individual scores (0–10) and specific feedback.

### Overall Score

Calculated as a **weighted average** of criterion scores, scaled to 0–100:

```typescript
totalWeighted = criteria.reduce((acc, c) => {
  const w = weightMap.get(c.id) ?? 0
  const clamped = Math.max(0, Math.min(10, c.score))
  return acc + (clamped / 10) * w    // Normalize 0-10 → 0-1, then multiply by weight %
}, 0)
overallScore = Math.round(totalWeighted)
```

### Readiness Levels

| Level | Score Range |
|-------|-------------|
| `not-ready` | < 50 or critical ATS issues |
| `needs-work` | 50–69 |
| `good` | 70–84 |
| `excellent` | 85+ |

## Input Methods

### PDF Upload (preferred)

```typescript
// Extracted server-side via extractTextFromFile()
const extractedText = await extractTextFromFile(resumeFile)
if (!extractedText || extractedText.length < 10) {
  // Error: file may be image-based or scanned
}
```

Supported: PDF (via unpdf), DOCX (via mammoth). UI currently only accepts PDF uploads. Text paste is also supported.

**Not supported**: DOC, TXT — despite what previous docs claimed.

### Text Paste (fallback)

```typescript
// Minimum 50 characters required
if (resumeText.length < 50) {
  // Error: resume text too short
}
```

### Optional Context

Users can optionally provide:
- `jobDescription` — for role-specific analysis
- `targetRole` — for keyword alignment
- `seniority` — `"junior" | "mid" | "senior" | "lead"`

## Enhanced Response Structure

The API returns a rich `EnhancedEvaluateResumeResponse`:

```typescript
interface EnhancedEvaluateResumeResponse {
  overallScore: number                          // 0-100 weighted
  criteria: {
    id: string
    label: string
    subDimensions: {
      id: string
      label: string
      score: number                             // 0-10
      feedback: string
    }[]
    score: number                               // 0-10
    feedback: string
    priority: "high" | "medium" | "low"         // "high" if score < 6 && weight >= 10
  }[]
  readinessLevel: "not-ready" | "needs-work" | "good" | "excellent"
  atsScore: number                              // 0-100 separate ATS score
  keywordMatch: {
    matched: string[]                           // Keywords found in resume
    missing: string[]                           // Keywords absent from resume
  }
  roleAlignment?: number                        // 0-100 (only if job description provided)
  improvementRoadmap: {
    phase: "immediate" | "short-term" | "long-term"
    action: string
    impact: "high" | "medium" | "low"
    estimatedTime: string
  }[]
  competitiveAdvantage: string[]                // 3-5 things that make candidate stand out
  redFlags: string[]                            // 2-4 critical issues
  strengths: string[]                           // Up to 8
  improvements: string[]                        // Up to 8
  quickWins: string[]                           // Up to 8
  atsTips: string[]                             // Up to 8
  summary: string                               // Executive summary
  extractedData: {                              // Structured data for document generation
    fullName?: string
    email?: string
    phone?: string
    address?: string
    linkedin?: string
    website?: string
    jobTitle?: string
    company?: string
    department?: string
    professionalSummary?: string
    experience: { company: string, role: string, startDate: string, endDate: string | null, isCurrent: boolean, description: string }[]
    education: { school: string, degree: string, field: string, startDate: string, endDate: string, gpa?: string }[]
    skills: string[]
  }
  creditToken?: string                          // New JWT after credit consumption
}
```

## Credit Consumption Flow

Evaluation is the operation that **consumes** a credit. The flow is:

```
1. Read credit token from cookie or Authorization header
2. Verify JWT signature and validity
3. Check creditsUsed < creditsTotal (else 402)
4. Run AI evaluation (expensive operation)
5. Parse and validate AI response
6. Consume credit: useCredit(creditToken)
   → Verifies token freshness
   → Cross-checks Stripe metadata for replay
   → Increments creditsUsed
   → Mints new JWT with new JTI
   → Marks old JTI as consumed in KV
7. Backup to Stripe metadata (CAS write)
8. Set new credit cookie on response
9. Return evaluation results + new creditToken
```

**Important**: Credit is consumed AFTER successful AI work + parsing. If the AI fails, the credit is NOT consumed.

### Race Condition Handling

If credit consumption fails due to a concurrent request:
1. Try to get the replacement token from the winner: `getReplacementCreditToken(oldToken)`
2. If found → use the winner's already-consumed token, still return the evaluation
3. If not found → return 409 (credit not consumed, user can retry)

## Evaluation-to-Generation Data Flow

After evaluation, the `extractedData` field enables seamless resume generation:

```
/evaluate page
    ↓
AI returns extractedData (structured resume data)
    ↓
Evaluation summary saved to localStorage via saveEvaluationSummary()
    ↓
User navigates to /generate (or is auto-redirected)
    ↓
/generate loads evaluationContext from localStorage
    ↓
Evaluation context passed to generation API
    ↓
AI generates improved resume addressing weak areas
```

The `extractedData` populates the `formData` in localStorage, so the generation page has structured data to work with.

## AI Response Parsing (`coerceJson`)

The Qwen3.5 model sometimes returns malformed JSON. The `coerceJson()` function handles:

1. **Code fences**: Strips ` ```json ` and ` ``` `
2. **Bare `undefined`**: Replaces with `null` (Qwen3.5 outputs JS `undefined`)
3. **Single-quoted strings**: Converts to double-quoted
4. **Trailing commas**: Removes before `}` or `]`
5. **Wrapped content**: Extracts largest `{...}` block
6. **Missing braces**: Wraps content starting with `"criteria":`

## Priority Classification

Each criterion gets a priority:
- **high**: score < 6 AND weight >= 10
- **medium**: score < 7
- **low**: otherwise

## UI Components

### ScoreOverview (288 lines)

- Animated circular score display (0–100, animates over 1.5s)
- ATS compatibility score
- Role alignment score (when available)
- Color-coded readiness level badges
- Uses `TrendingUp`, `Shield`, `Target` icons

### RadarChart (102 lines)

- `recharts` `RadarChart` visualization
- Shows actual scores vs ideal benchmark scores
- Criteria displayed on polar angle axis
- Includes `PolarGrid`, `PolarAngleAxis`, `PolarRadiusAxis`, `Legend`

## Important Patterns

### Credit Verification Before Evaluation

```typescript
creditToken = getCreditCookie(req) ?? /* Bearer header fallback */
if (!creditToken) return 401

let creditPayload = await verifyCreditToken(creditToken)
if (creditPayload.creditsUsed >= creditPayload.creditsTotal) return 402
```

### Credit Consumption After Success

```typescript
// Credit consumed ONLY after AI work + parsing succeeds
const creditResult = await useCredit(creditToken)
newToken = creditResult.newToken

// Stripe metadata backup (best-effort)
await backupCreditUsage(creditPayload.purchaseId, ...)
```

### Environment Variables

| Variable | Purpose |
|----------|---------|
| `TOGETHER_API_KEY` | Together AI API access |
| `TOGETHER_MODEL_EVALUATION` | Override default model (optional) |

## Important Notes

- **10 criteria**, not 8 — the old docs omitted `skills_relevance`, `tailoring`, `clarity_conciseness`, `consistency_grammar`, and `professional_brand` while listing only the original 8
- **PDF upload or text paste only** — NOT DOC/DOCX/TXT as previously claimed
- **Credit consumption is post-success** — if AI fails, the credit is not consumed
- **Evaluation is included in credits** — it is not a separate €3.99 payment
