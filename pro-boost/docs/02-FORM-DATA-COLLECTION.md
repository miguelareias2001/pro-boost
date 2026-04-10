# Domain 2: Resume Evaluation & Upload

## Overview

The Evaluate page (`/evaluate`) is where users submit their resume for AI-powered analysis. Users can upload a PDF or paste resume text, optionally specify a target role and job description, and receive a detailed 10-criteria evaluation with an overall score. One credit is consumed per evaluation. The extracted data then flows to the generation step.

## Files Involved

- **`app/evaluate/page.tsx`**: Evaluation UI — input form, results display, access gate
- **`app/api/evaluate-resume/route.ts`**: Evaluation API — AI scoring endpoint
- **`lib/types.ts`**: Type definitions

## Key Concepts

### Credit Gate

The evaluate page checks credit balance on mount:

```
GET /api/credits/balance
  → Reads JWT from HttpOnly cookie
  → Cross-checks Stripe for payment status
  → Returns { total: number, used: number, remaining: number }
```

If no credits are available, the page renders an access gate with:
- A "Buy Credits" button linking to `/`
- A credit recovery option

### Input Modes

Two mutually supported input methods:

| Mode | Input | Validation |
|---|---|---|
| **PDF Upload** | File input with `accept=".pdf"` | Must be a valid PDF |
| **Text Paste** | Textarea | Minimum 50 characters |

Either method is acceptable. The form sends `multipart/form-data` with the chosen input.

### Optional Fields

| Field | Type | Description |
|---|---|---|
| `targetRole` | string | Desired job title for targeted scoring |
| `seniority` | select | `junior` \| `mid` \| `senior` \| `lead` |
| `jobDescription` | textarea | Target job description for alignment scoring |

### CSRF Protection

All form submissions include a CSRF token fetched from `/api/csrf-token`.

## Data Flow

### Submission

```
User fills form (PDF or text + optional fields)
  → POST /api/evaluate-resume (multipart/form-data)
  → Consumes 1 credit via useCredit()
  → AI: together.chat.completions.create (Qwen/Qwen3.5-9B)
  → Returns EnhancedEvaluateResumeResponse
```

### Request Format

```
Content-Type: multipart/form-data

Fields:
  resumeFile: File (PDF)        — OR —
  resumeText: string (min 50 chars)
  targetRole?: string
  seniority?: "junior" | "mid" | "senior" | "lead"
  jobDescription?: string
  csrfToken: string
```

### Response Format

```typescript
interface EnhancedEvaluateResumeResponse {
  overallScore: number              // 0-100
  criteria: {
    id: string
    label: string
    subDimensions: {
      id: string
      label: string
      score: number                 // 0-10
      feedback: string
    }[]
    score: number                   // 0-10
    feedback: string
    priority: "high" | "medium" | "low"
  }[]                               // 10 items, each scored 0-10
  readinessLevel: string
  atsScore: number
  keywordMatch: {
    matched: string[]               // Keywords found in resume
    missing: string[]               // Keywords absent from resume
  }
  roleAlignment: number
  improvementRoadmap: {
    phase: "immediate" | "short-term" | "long-term"
    action: string
    impact: "high" | "medium" | "low"
    estimatedTime: string
  }[]
  competitiveAdvantage: string[]
  redFlags: string[]
  extractedData: Record<string, unknown>  // Parsed resume content
  creditToken: string               // Rotated JWT
}
```

### Post-Evaluation Data Flow

On successful evaluation, the page:

1. Saves `extractedData` to `localStorage` (key: `"formData"`)
2. Saves evaluation summary to `localStorage` (key: `"evaluationSummary"`)
3. Displays results with interactive visualizations
4. Shows CTA: "Generate Improved Resume" → `/generate`

## AI Configuration

The evaluation endpoint uses Together AI:

```typescript
together.chat.completions.create({
  model: "Qwen/Qwen3.5-9B",
  temperature: 0.7,
  max_tokens: 8192,
  messages: [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt }
  ]
})
```

### 10 Evaluation Criteria

| # | Key | Name | Weight | Description |
|---|---|---|---|---|
| 1 | `format_readability` | Formatting & Readability | 10% | Visual layout, consistency, readability |
| 2 | `structure_sections` | Structure & Sections | 10% | Section organization and completeness |
| 3 | `achievement_impact` | Achievement Orientation | 12% | Action-driven language, results focus |
| 4 | `quantification_metrics` | Quantification & Metrics | 10% | Numbers, percentages, measurable outcomes |
| 5 | `skills_relevance` | Skills Relevance & Keywords | 12% | Keyword optimization, skill alignment |
| 6 | `tailoring` | Tailoring to Target Role | 10% | Role-specific customization |
| 7 | `ats_optimization` | ATS Optimization | 8% | Applicant tracking system compatibility |
| 8 | `clarity_conciseness` | Clarity & Conciseness | 10% | Clear, impactful communication |
| 9 | `consistency_grammar` | Consistency & Grammar | 9% | Grammar, spelling, formatting consistency |
| 10 | `professional_brand` | Professional Branding | 9% | Overall professional narrative |

Each criterion is scored 0-10. The weighted sum produces the overall score (0-100).

## Results Display

### ScoreOverview

- Animated circular progress indicator showing the overall score (0-100)
- Color-coded: green (70+), yellow (40-69), red (0-39)

### RadarChart

- Built with `recharts`
- Spider/radar visualization of all 10 criteria scores
- Interactive hover tooltips

### Tabbed Analysis

Results are organized into tabs:
- **Overview** — Overall score and readiness level
- **Criteria Breakdown** — Individual criterion scores with explanations
- **Improvement Roadmap** — Prioritized action items
- **ATS & Keywords** — ATS score, keyword match analysis
- **Competitive Edge** — Strengths and differentiators
- **Red Flags** — Critical issues requiring attention

### CTA

After viewing results, users click "Generate Improved Resume" to proceed to `/generate`.

## Credit Consumption

The evaluation endpoint consumes exactly 1 credit via `useCredit()`:

```
useCredit() (in evaluate-resume/route.ts)
  → Reads JWT from cookie
  → Validates credit availability (creditsUsed < creditsTotal)
  → Cross-checks Stripe payment status
  → Increments creditsUsed by 1
  → Rotates JWT (new token, same balance)
  → Tracks JTI in KV store (24h TTL) for replay prevention
  → Returns updated creditToken
```

## Common Tasks

### Adding an Optional Field

1. Add the field to the form in `app/evaluate/page.tsx`
2. Include it in the `multipart/form-data` submission
3. Extract it from the request in `app/api/evaluate-resume/route.ts`
4. Incorporate into the AI prompt as context

### Modifying Evaluation Criteria

1. Edit the criteria definitions in `app/api/evaluate-resume/route.ts`
2. Update the AI system prompt to reflect new criteria
3. Adjust weight calculations in the response handler
4. Update the RadarChart and tab display in `app/evaluate/page.tsx`

### Changing the AI Model

1. Update the `model` parameter in the `together.chat.completions.create` call
2. Optionally set `TOGETHER_MODEL_EVALUATION` environment variable for the evaluation model

## Testing Checklist

- [ ] Credit balance checked on page mount
- [ ] Access gate shown when no credits available
- [ ] PDF upload accepts `.pdf` files only
- [ ] Text paste enforces 50-character minimum
- [ ] Optional fields (targetRole, seniority, jobDescription) submit correctly
- [ ] CSRF token included in submission
- [ ] One credit consumed per evaluation
- [ ] Overall score displayed in animated circular indicator
- [ ] RadarChart renders all 10 criteria
- [ ] All tabs display correct data
- [ ] extractedData saved to localStorage
- [ ] "Generate Improved Resume" CTA navigates to `/generate`
- [ ] Error states handled gracefully (network failure, AI error)

---

*Last Updated: April 2026*
