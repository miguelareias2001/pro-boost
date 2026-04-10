# Domain 6: Resume Generation & Download

## Overview

After purchasing credits and completing an evaluation, users can generate optimized resumes. The AI (Together AI, Qwen/Qwen3.5-9B) returns **HTML content** (not PDF). The client-side code then converts this HTML into downloadable PDFs using jsPDF with six visual themes. An HTML preview is available via a sandboxed iframe.

**This app only generates resumes.** There is no multi-document type support (no business cards, no email signatures).

## Key Files

| File | Purpose |
|------|---------|
| `app/generate/page.tsx` | Generation page — triggers AI, previews, converts to PDF, downloads |
| `app/api/generate-document/route.ts` | AI generation API (Together AI) |
| `lib/together-client.ts` | Together AI client config, model constants |
| `lib/types.ts` | `GeneratedFile`, `GenerateDocumentResponse` types |
| `lib/evaluate/summary.ts` | Loads evaluation context from localStorage |

## AI Provider

- **Provider**: Together AI (`together-ai` SDK)
- **Model**: `Qwen/Qwen3.5-9B` (configurable via `TOGETHER_MODEL_GENERATION`)
- **Reasoning disabled**: Qwen3.5 is a hybrid thinking model that puts output in `message.reasoning` instead of `message.content` by default. Structured-output calls set `{ reasoning: { enabled: false } }`.
- **Timeout**: 180 seconds per attempt, max 1 retry

## Generation Flow

### Page Initialization (`/generate`)

```
1. Fetch /api/credits/balance → verify valid credits
   → 401 or failure: redirect to /evaluate
2. Load selectedStyles from localStorage (fallback: ["modern"])
3. Load formData from localStorage
4. Load evaluationContext from localStorage (from prior evaluation)
5. Fetch CSRF token from /api/csrf-token
6. Auto-start generation when all data is ready
```

### Generation Loop

The page generates one resume per selected style sequentially:

```typescript
for (const style of selectedStyles) {
  // 1. POST /api/generate-document
  const response = await fetch("/api/generate-document", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify({
      type: "resume",
      formData,
      style,
      evaluationContext,   // Passed so AI addresses weak areas
    }),
  })

  // 2. Handle auth failure (expired JWT)
  if (response.status === 401) {
    router.push("/evaluate?reason=expired")
    return
  }

  // 3. Parse result
  const result = await response.json()

  // 4. Create file object (content is HTML from AI)
  const file: GeneratedFile = {
    id: `resume-${style}`,
    type: "resume",
    style,
    variation: 1,
    filename: `resume-${style}.pdf`,
    content: result.content,     // HTML string from AI
    format: "pdf",               // Intended final format
    size: `${Math.round(result.content.length / 1024)} KB`,
  }
}
```

**Key difference from legacy docs**: The AI returns HTML, not PDF. The `format: "pdf"` indicates the intended output format after client-side conversion.

### Evaluation Context Integration

If the user completed an evaluation on `/evaluate`, its summary is loaded from localStorage and passed to the generation API. This allows the AI to:
- Address specific weak areas identified in the evaluation
- Add missing keywords flagged during evaluation
- Focus on the top weaknesses shown in the UI

The evaluation insights card is displayed at the top of the generate page showing the evaluation score, top weaknesses, and missing keywords.

## Client-Side PDF Generation (jsPDF)

When the user clicks **Download**, the HTML content is converted to PDF client-side using jsPDF — not server-side.

### Six Theme Configurations

```typescript
const themes: Record<StyleType, ThemeConfig> = {
  modern:     { primary: [59, 130, 246],  font: "helvetica", headingCase: "uppercase", headerFill: true  },
  classic:    { primary: [31, 41, 55],    font: "times",     headingCase: "title",     headerFill: false },
  creative:   { primary: [124, 58, 237],  font: "helvetica", headingCase: "uppercase", headerFill: true  },
  minimal:    { primary: [0, 0, 0],       font: "helvetica", headingCase: "uppercase", headerFill: false },
  corporate:  { primary: [30, 58, 138],   font: "helvetica", headingCase: "uppercase", headerFill: true  },
  vibrant:    { primary: [234, 88, 12],   font: "helvetica", headingCase: "uppercase", headerFill: true  },
}
```

### PDF Structure

Each theme renders a structured resume from `formData` in localStorage:

1. **Header**: Name (uppercase or title case based on theme), job title, company
   - `headerFill: true` → colored banner with white text
   - `headerFill: false` → plain text with underline separator
2. **Contact**: Email, phone, address
3. **Professional Summary**: Full text block
4. **Work Experience**: Company, role, duration, bullet-pointed descriptions
5. **Education**: Institution, degree, dates
6. **Skills**: Joined with separator

### Fallback

If `formData` is unavailable, the code falls back to parsing the raw HTML using `DOMParser`, extracting text content line-by-line.

### PDF Download Implementation

```typescript
const downloadFile = async (file: GeneratedFile) => {
  const pdf = await generatePDF(file.content, file.filename, file.style)
  const pdfBlob = pdf.output("blob")
  const url = URL.createObjectURL(pdfBlob)
  const link = document.createElement("a")
  link.href = url
  link.download = file.filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
```

## HTML Preview

Previews open in a new browser tab with a sandboxed iframe:

```typescript
const previewFile = (file: GeneratedFile) => {
  const newWindow = window.open("", "_blank")
  newWindow.document.write(
    "<!DOCTYPE html><html><head>...</head>" +
    "<body><iframe sandbox='' srcdoc='" + escaped + "' style='width:100%;height:100vh;border:none'></iframe></body></html>"
  )
}
```

- The `sandbox` attribute (empty value) applies maximum restrictions
- `srcdoc` injects the AI-generated HTML directly
- Content is escaped to prevent attribute injection

## Content Sanitization

The server-side generation API sanitizes AI output:
- Strips markdown fences: `content.replace(/```html\n?/gi, "").replace(/```\n?/g, "")`
- Removes `<script>` tags: `/<script[\s\S]*?<\/script>/gi`
- Removes `<style>` tags: `/<style[\s\S]*?<\/style>/gi`
- Output must be pure HTML with inline CSS only

## Data Structures

### GeneratedFile

```typescript
interface GeneratedFile {
  id: string              // e.g., "resume-modern"
  type: "resume"          // Always "resume" — no other types
  style: StyleType        // "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"
  variation: number       // Always 1
  filename: string        // e.g., "resume-modern.pdf"
  content: string         // Raw HTML from AI
  format: "pdf"           // Intended final format after jsPDF conversion
  size: string            // Human-readable size (e.g., "45 KB")
}
```

## State Management

```typescript
const [selectedStyles, setSelectedStyles] = useState<StyleType[]>([])
const [formData, setFormData] = useState<Record<string, unknown> | null>(null)
const [progress, setProgress] = useState(0)
const [currentStep, setCurrentStep] = useState("")
const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([])
const [isComplete, setIsComplete] = useState(false)
const [error, setError] = useState<string | null>(null)
const [quotaError, setQuotaError] = useState(false)
const [evaluationContext, setEvaluationContext] = useState<EvaluationSummary | null>(null)
const [csrfToken, setCsrfToken] = useState<string | null>(null)

const generationStartedRef = useRef(false)  // Prevents duplicate generation in StrictMode
```

### Data Sources

| Data | Source | Key |
|------|--------|-----|
| Selected styles | `localStorage` | `"selectedStyles"` |
| Form data | `localStorage` | `"formData"` |
| Evaluation context | `localStorage` | Via `loadEvaluationSummary()` |
| CSRF token | `/api/csrf-token` | Fetched on mount |
| Credit balance | `/api/credits/balance` | Cookie-based auth |

## Download All

The "Download All Files" button triggers sequential downloads with 1-second delays between each:

```typescript
const downloadAll = () => {
  generatedFiles.forEach((file, index) => {
    setTimeout(() => downloadFile(file), index * 1000)
  })
}
```

## Post-Generation Navigation

After successful generation, users can:
- **Evaluate Another Resume** → navigates to `/evaluate`
- **Download All Again** → re-triggers download of all files
- Individual **Preview** and **Download** buttons per file

## Important Patterns

### One-Time Generation Guard

```typescript
const generationStartedRef = useRef(false)

useEffect(() => {
  if (selectedStyles.length > 0 && formData && csrfToken && !generationStartedRef.current) {
    generationStartedRef.current = true
    startGeneration()
  }
}, [selectedStyles, formData, csrfToken, startGeneration])
```

Prevents React StrictMode from triggering duplicate API calls.

### Credit Expiry Redirect

```typescript
if (response.status === 401) {
  router.push("/evaluate?reason=expired")
  return
}
```

If the credit JWT is expired or invalid during generation, the user is redirected to the evaluation page with a reason parameter.

## Important Notes

- **Resumes only** — the app does not generate business cards, email signatures, or other document types
- **AI returns HTML** — PDF conversion happens entirely client-side via jsPDF
- **Sequential generation** — each style is generated one at a time to preserve UX clarity
- **Credit consumption** — generation does NOT consume an additional credit. The credit was already consumed during the evaluation step. Generation is included with every evaluation.
