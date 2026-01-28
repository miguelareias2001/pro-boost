# Domain 7: Resume Evaluation (Bonus Feature)

## Overview
Resume Evaluation is an optional, monetized feature that allows users to submit their resumes for AI-powered analysis. Unlike the document generation workflow, this is a standalone feature accessible from the home page and provides detailed feedback on resume quality.

## Files Involved
- **`app/evaluate/page.tsx`**: Evaluation UI and orchestration (338 lines)
- **`app/api/evaluate-resume/route.ts`**: AI evaluation API route (287 lines)
- **`lib/types.ts`**: `EvaluationCriterion`, `EvaluateResumeRequest`, `EvaluateResumeResponse` types

## Key Difference from Document Generation

| Aspect | Document Generation | Resume Evaluation |
|--------|-------------------|-------------------|
| **Flow** | Linear workflow (5 steps) | Standalone feature |
| **Input** | Form data (structured) | File upload (unstructured) |
| **AI Task** | Content generation | Content analysis |
| **Output** | New documents | Feedback report |
| **Cost** | €4.99-€7.99 | €3.99 (flat fee per evaluation) |

## Data Structures

### EvaluationCriterion
```typescript
export interface EvaluationCriterion {
  id: string                // Unique identifier
  label: string             // Display name
  description: string       // What it evaluates
  weight: number            // Importance (percentage)
}
```

### Default Evaluation Criteria
```typescript
function defaultCriteria(): EvaluationCriterion[] {
  return [
    {
      id: "format_readability",
      label: "Formatting & Readability",
      description: "Clean layout, consistent styling, whitespace, scannability...",
      weight: 10,
    },
    {
      id: "structure_sections",
      label: "Structure & Sections",
      description: "Clear sections, logical order, effective headings...",
      weight: 10,
    },
    {
      id: "achievement_impact",
      label: "Achievement Orientation",
      description: "Outcomes over duties, strong verbs, tangible results...",
      weight: 12,
    },
    {
      id: "quantification_metrics",
      label: "Quantification & Metrics",
      description: "Numbers, KPIs, measurable results (%, $, time, growth)...",
      weight: 10,
    },
    {
      id: "keyword_ats",
      label: "Keyword Match & ATS Optimization",
      description: "Industry keywords, ATS-friendly formatting, scannability...",
      weight: 15,
    },
    {
      id: "experience_relevance",
      label: "Experience Relevance & Clarity",
      description: "Clear job titles, company info, relevant experience...",
      weight: 12,
    },
    {
      id: "education_skills",
      label: "Education & Skills Section",
      description: "Relevant degrees, certifications, technical/soft skills...",
      weight: 11,
    },
    {
      id: "error_gaps",
      label: "Grammar, Errors & Gaps",
      description: "No typos, consistent tense, no unclear gaps or vague dates...",
      weight: 10,
    },
  ]
}
```

### Response Structure
```typescript
interface EvalResponse {
  overallScore: number           // 0-100 percentage
  criteria: {
    id: string
    label: string
    score: number               // 0-100
    feedback: string            // Specific feedback
  }[]
  strengths: string[]           // Key strengths
  improvements: string[]        // Areas to improve
  quickWins: string[]          // Easy fixes
  atsTips: string[]            // ATS optimization tips
  summary: string              // Executive summary
  error?: string               // If evaluation failed
}
```

## User Flow

### 1. Initiation
- User clicks "Try Resume Evaluator" from home page
- Navigates to `/evaluate`
- Sees evaluation overview and pricing (€3.99)

### 2. Resume Upload
```tsx
<div>
  <Input 
    type="file" 
    accept=".pdf,.doc,.docx,.txt"
    onChange={handleFileSelect}
  />
  <p>Supported: PDF, DOC, DOCX, TXT (max 5MB)</p>
</div>
```

Supported formats:
- PDF (primary)
- DOC/DOCX (Word)
- TXT (plain text)
- Max size: 5MB

### 3. Payment Gate
- Payment form displays (Stripe)
- User pays €3.99 (flat fee)
- On success, evaluation starts

### 4. Evaluation Processing
- Resume file sent to API with base64 encoding
- Gemini AI analyzes resume
- Scores against 8 criteria
- Generates feedback

### 5. Results Display
- Overall score prominently displayed
- Per-criterion scores and feedback
- Lists of strengths, improvements, quick wins
- ATS-specific tips
- Executive summary

## API Endpoint: POST /api/evaluate-resume

### File Handling
```typescript
async function fileToGenerativePart(file: File) {
  const base64EncodedData = Buffer.from(
    await file.arrayBuffer()
  ).toString("base64")
  
  return {
    inlineData: {
      data: base64EncodedData,
      mimeType: file.type,
    },
  }
}
```

### Request Processing
```typescript
export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const file = formData.get("file") as File
  const customCriteria = formData.get("criteria") 
    ? JSON.parse(formData.get("criteria") as string)
    : defaultCriteria()
  
  // Validate file
  if (!file || !isSupportedFormat(file.type)) {
    return NextResponse.json(
      { error: "Unsupported file format" },
      { status: 400 }
    )
  }
  
  // Convert to part for Gemini
  const resumePart = await fileToGenerativePart(file)
  
  // Build evaluation prompt
  const prompt = buildEvaluationPrompt(customCriteria)
  
  // Call Gemini with file
  const response = await generateText({
    model: google("gemini-2.0-flash"),
    messages: [
      {
        role: "user",
        content: [
          resumePart,  // Actual resume file
          prompt       // Evaluation instructions
        ]
      }
    ]
  })
  
  // Parse response
  return parseEvaluationResponse(response.text)
}
```

### Why Gemini 2.0 Flash?
- **Vision Capability**: Can read PDF and image files
- **Fast Processing**: Quick turnaround on file analysis
- **Cost Effective**: Lower cost than larger models
- **Accurate**: Good balance of speed and quality

## Payment Implementation

### Payment Flow for Evaluation
```tsx
// Similar to document checkout, but simpler:
// 1. User uploads file
// 2. Clicks "Evaluate Resume"
// 3. PaymentForm component handles Stripe
// 4. On success, calls evaluation API
```

### Price
```typescript
const EVALUATION_PRICE_CENTS = 399  // €3.99 (399 cents)
```

### Payment Intent Creation
```typescript
fetch("/api/create-payment-intent", {
  method: "POST",
  body: JSON.stringify({
    amount: EVALUATION_PRICE_CENTS,
    types: ["resume-evaluation"],  // Special type
    styles: ["n-a"],               // Not applicable
    formData: { fullName: "Resume Evaluation" }
  })
})
```

## Evaluation Criteria System

### Criteria Definition
Each criterion has:
- **ID**: Unique identifier
- **Label**: Display name
- **Description**: What it measures
- **Weight**: Importance percentage (total = 100%)

### Weight Calculation
```typescript
// Criteria weights sum to 100%
weights = [10, 10, 12, 10, 15, 12, 11, 10] // Sum = 100

// Overall score = weighted average
overallScore = (score1 * 0.10) + (score2 * 0.10) + ... + (score8 * 0.10)
```

### Customization (Future)
Users could eventually choose which criteria to evaluate:
```typescript
// Allow users to adjust weights
const customCriteria = criteria.map(c => ({
  ...c,
  weight: userSelectedWeight[c.id]
}))
```

## Results Display

### Overall Score Display
```tsx
<div className="text-center">
  <div className="text-6xl font-bold text-blue-600">
    {overallScore}
  </div>
  <p className="text-xl text-gray-600">Overall Resume Score</p>
</div>
```

### Per-Criterion Scores
```tsx
<div className="space-y-4">
  {criteria.map(criterion => (
    <Card key={criterion.id}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{criterion.label}</CardTitle>
          <Badge>{criterion.score}/100</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <p>{criterion.feedback}</p>
      </CardContent>
    </Card>
  ))}
</div>
```

### Feedback Sections
```tsx
<div className="space-y-6">
  {/* Strengths */}
  <div>
    <h3 className="font-bold mb-3">✨ Strengths</h3>
    <ul className="list-disc space-y-2">
      {strengths.map(s => <li key={s}>{s}</li>)}
    </ul>
  </div>
  
  {/* Quick Wins */}
  <div>
    <h3 className="font-bold mb-3">⚡ Quick Wins</h3>
    <ul className="list-disc space-y-2">
      {quickWins.map(w => <li key={w}>{w}</li>)}
    </ul>
  </div>
  
  {/* Improvements */}
  <div>
    <h3 className="font-bold mb-3">🎯 Areas for Improvement</h3>
    <ul className="list-disc space-y-2">
      {improvements.map(i => <li key={i}>{i}</li>)}
    </ul>
  </div>
  
  {/* ATS Tips */}
  <div>
    <h3 className="font-bold mb-3">🤖 ATS Optimization Tips</h3>
    <ul className="list-disc space-y-2">
      {atsTips.map(tip => <li key={tip}>{tip}</li>)}
    </ul>
  </div>
</div>
```

## Error Handling

### Common Issues
| Issue | Cause | Solution |
|-------|-------|----------|
| "File too large" | Upload > 5MB | Reduce file size |
| "Unsupported format" | Not PDF/DOC/TXT | Convert to supported format |
| "Failed to evaluate" | API error | Check API key, retry |
| "Unable to read file" | Corrupted file | Re-upload fresh copy |

### Error Messages
```typescript
if (!file) return "Please select a file"
if (file.size > 5 * 1024 * 1024) return "File must be under 5MB"
if (!supportedMimes.includes(file.type)) return "Unsupported file type"
```

## State Management

### Evaluation State
```typescript
const [file, setFile] = useState<File | null>(null)
const [loading, setLoading] = useState(false)
const [error, setError] = useState<string | null>(null)
const [results, setResults] = useState<EvalResponse | null>(null)
const [paymentComplete, setPaymentComplete] = useState(false)
```

### Payment Form Integration
```tsx
function PaymentForm({ onSuccessfulPayment }: Props) {
  // Handle Stripe payment
  // On success: call onSuccessfulPayment()
  // In parent: setPaymentComplete(true) triggers evaluation
}

// In parent component
useEffect(() => {
  if (paymentComplete && file) {
    evaluateResume()
  }
}, [paymentComplete, file])
```

## Important Patterns

### File Upload Handling
```typescript
const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
  const selectedFile = e.target.files?.[0]
  if (selectedFile) {
    setFile(selectedFile)
    setError(null)  // Clear previous error
  }
}
```

### FormData for File Upload
```typescript
const evaluateResume = async () => {
  const formData = new FormData()
  formData.append("file", file!)
  formData.append("criteria", JSON.stringify(customCriteria))
  
  const response = await fetch("/api/evaluate-resume", {
    method: "POST",
    body: formData  // Not JSON!
  })
  
  const result = await response.json()
  setResults(result)
}
```

**Why FormData?**
- File objects can only be sent via `FormData`
- Cannot JSON.stringify() File objects
- `Content-Type` automatically set to `multipart/form-data`

### Progress Feedback During Evaluation
```typescript
// While evaluating, show loading state
{loading && (
  <div className="flex items-center gap-2">
    <Loader2 className="animate-spin" />
    <span>Evaluating your resume...</span>
  </div>
)}
```

## Common Tasks

### Adding New Evaluation Criterion
1. Add to `defaultCriteria()` in `app/api/evaluate-resume/route.ts`
2. Update total weight sum to 100%
3. Add to prompt instructions
4. Test that new criterion appears in results
5. Document new criterion in responses

### Changing Evaluation Price
```typescript
const EVALUATION_PRICE_CENTS = 399  // Change from 399 to new amount (in cents)
```
Price flows automatically through:
- Payment initialization
- Checkout display
- Payment processing

### Improving Evaluation Quality
1. **Better Criteria**: Add more specific evaluation points
2. **Better Prompts**: More detailed instructions to Gemini
3. **Example Resumes**: Include examples in prompt
4. **Feedback Templates**: Better feedback text generation

### Adding Export of Results
```typescript
const exportResults = () => {
  const pdf = generatePDF(results)  // Use jsPDF or similar
  downloadFile(pdf, "resume-evaluation.pdf")
}
```

## Testing Checklist
- [ ] File upload accepts PDF, DOC, DOCX, TXT
- [ ] File size validation works (< 5MB)
- [ ] Payment form displays and validates
- [ ] Test payment succeeds (€3.99 flat fee)
- [ ] Evaluation starts after payment
- [ ] All criteria scores display (0-100)
- [ ] Weights sum to 100%
- [ ] Strengths list populated
- [ ] Quick wins list populated
- [ ] Improvements list populated
- [ ] ATS tips list populated
- [ ] Overall score calculated correctly
- [ ] Error handling works (bad file, timeout)
- [ ] Results display responsive on mobile
- [ ] Dark mode styling correct
- [ ] Can copy results to clipboard (future)

## Important Gotchas

⚠️ **FormData vs JSON**: File uploads MUST use `FormData`, not `JSON.stringify()`.

⚠️ **Base64 Encoding**: When converting file to base64, must use proper encoding:
```typescript
// ✅ Correct
Buffer.from(await file.arrayBuffer()).toString("base64")

// ❌ Wrong
btoa(file.text())  // Won't work for binary files
```

⚠️ **File MIME Types**: Check against real MIME types:
```typescript
// ✅ Correct
file.type === "application/pdf"
file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

// ❌ Wrong
file.type === ".pdf"  // Won't match
```

⚠️ **API Timeout**: Large resumes or slow networks might timeout. Consider adding progress updates or chunking.

⚠️ **Weight Normalization**: If user modifies weights, ensure they sum to 100% before calculation.

## Future Enhancements

Potential improvements to the evaluation feature:
1. **Batch Evaluation**: Evaluate multiple resumes at once
2. **Comparison**: Compare resume against job description
3. **Templates**: Suggest specific resume template
4. **Export**: Download results as PDF
5. **Sharing**: Generate shareable evaluation link
6. **History**: Save evaluation results for user
7. **Benchmarking**: Compare against average scores
8. **Interactive Feedback**: Click on feedback to expand/explain

*Last Updated: 2026-01-27 to sync pricing with actual implementation (€3.99 flat fee)*
