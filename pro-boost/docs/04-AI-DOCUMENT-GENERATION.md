# Domain 4: AI Document Generation

## Overview
AI Document Generation is the core engine of Pro Boost. It takes user data and style choices and generates professional HTML/PDF documents using Google's Gemini AI model. This domain handles the complex prompting and output formatting.

## Files Involved
- **`app/api/generate-document/route.ts`**: Core generation API route (399 lines)
- **`app/generate/page.tsx`**: Generation UI and orchestration (738 lines)
- **`lib/types.ts`**: `GenerateDocumentRequest`, `GenerateDocumentResponse`, `GeneratedFile` types

## Architecture

### Generation Pipeline

```
User Submits (style + formData)
    ↓
POST /api/generate-document
    ↓
Validate API key & parameters
    ↓
Build style-specific prompt
    ↓
Call Gemini AI (generateText)
    ↓
Extract raw HTML from response
    ↓
Return HTML content
    ↓
Client saves & displays document
```

## API Endpoint: POST /api/generate-document

### Request Interface
```typescript
interface GenerateDocumentRequest {
  type: DocumentType          // "resume" | "business-card" | "email-signature"
  formData: FormData           // User's input data
  style: StyleType            // Design style (modern, classic, etc.)
}
```

### Response Interface
```typescript
interface GenerateDocumentResponse {
  content: string             // Pure HTML string
  type: DocumentType
  style: StyleType
  variation: 1                // Always 1 (single version per style)
  error?: string
}
```

## Core Constraints: STRICT_OUTPUT_CONSTRAINTS

These are **critical** rules passed to Gemini to ensure consistent, safe output:

```typescript
const STRICT_OUTPUT_CONSTRAINTS = `
OUTPUT REQUIREMENTS:
- Return ONLY a single complete HTML document string. No markdown. No code fences.
- Use semantic HTML where appropriate.
- Use inline CSS (style attributes) only. Do NOT include <style> tags.
- Do NOT include any <script> tags or JavaScript.
- Use web-safe system fonts only. Do NOT reference external fonts.
- Keep all colors as explicit HEX values. Do not use color names.
- Ensure sufficient color contrast for accessibility (WCAG AA where possible).
- Mobile-friendly: width 100%, readable on small screens.
- Avoid external images or assets. Use CSS shapes only.
- Keep the HTML minimal, valid, and self-contained.
- The <title> element must describe the document: "{TYPE} - {STYLE} Style".
`
```

### Why These Constraints?
1. **Inline CSS Only**: Ensures portability and printing compatibility
2. **No External Assets**: Documents must work offline and in email
3. **Web-safe Fonts**: Works across all browsers/email clients
4. **Hex Colors**: Consistent across platforms
5. **Semantic HTML**: Better for accessibility and ATS (resume parsing)
6. **No JavaScript**: Email clients reject scripts; data stays on-device

## Style System

### Style Metadata & Instructions

```typescript
const getStyleInstructions = (style: StyleType, type: DocumentType) => ({
  systemPrompt: "Design philosophy and guidelines...",
  designElements: "Specific visual elements to include..."
})
```

### Style Design Tokens

For each style, explicit tokens define appearance:

```typescript
interface StyleTokens {
  fontStack: string              // Font family (web-safe)
  headerBg: string               // Header background (hex or gradient)
  headerText: string             // Header text color
  text: string                   // Body text color
  accent: string                 // Highlight color
  subtle: string                 // Background tints
  sectionTitleCase: "uppercase" | "title"
  cornerRadius: string           // Border radius
  separator: string              // Divider color
}
```

Example (Modern style):
```typescript
modern: {
  fontStack: "Arial, Helvetica, sans-serif",
  headerBg: "#3B82F6",           // Blue
  headerText: "#FFFFFF",         // White
  text: "#111827",               // Dark gray
  accent: "#2563EB",             // Darker blue
  subtle: "#E5E7EB",             // Light gray
  sectionTitleCase: "uppercase",
  cornerRadius: "12px",
  separator: "#CBD5E1"           // Slate
}
```

## Document Type-Specific Prompts

### Resume Generation

**Unique Requirements**:
- ATS-friendly (parseable by resume scanning software)
- A4 portrait layout (210mm × 297mm, but responsive)
- Section order: Header → Summary → Experience → Education → Skills
- Quantified achievements (%, $, metrics)
- Semantic HTML (no tables for layout, use `<section>`, `<article>`)

**Tokens Applied**:
- `fontStack`: Applied to body
- `headerBg` + `headerText`: Header with name and contact
- `accent`: Section titles
- `separator`: Between sections
- `subtle`: Badge backgrounds

**Key Sections**:

```html
<!-- Header: Name + Contact -->
<header style="background: [headerBg]; color: [headerText];">
  <h1>[Full Name]</h1>
  <p>[Email] | [Phone] | [LinkedIn]</p>
</header>

<!-- Professional Summary -->
<section style="margin: 16px 0;">
  <h2 style="color: [accent];">PROFESSIONAL SUMMARY</h2>
  <p>[Professional Summary Text]</p>
</section>

<!-- Experience -->
<section>
  <h2 style="color: [accent];">EXPERIENCE</h2>
  <!-- Each entry: Company, Position, Duration, Bullets -->
</section>

<!-- Education -->
<section>
  <h2 style="color: [accent];">EDUCATION</h2>
  <!-- Each entry: Institution, Degree, Year -->
</section>

<!-- Skills -->
<section>
  <h2 style="color: [accent];">SKILLS</h2>
  <!-- Comma-separated or badges -->
</section>
```

### Business Card Generation

**Unique Requirements**:
- 16:9 aspect ratio screen preview (not to-scale print)
- Compact horizontal layout
- Contact information prominent
- Social links if available
- Print-ready CSS (no web-specific styles)

**Layout**:
```
[Logo/Avatar]  Name / Title / Contact
               Social Links
```

### Email Signature Generation

**Unique Requirements**:
- Inline format suitable for email clients
- No external images (CSS shapes for avatars)
- Minimal dimensions (typically 600px wide)
- Compatible with Outlook, Gmail, Apple Mail
- Includes social media icons (text-based)

## Implementation Flow

### 1. Receive Request
```typescript
export async function POST(req: NextRequest): Promise<NextResponse> {
  const { type, formData, style }: GenerateDocumentRequest = await req.json()
```

### 2. Validate API Key
```typescript
if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
  return NextResponse.json(
    { error: "Google API key not configured" },
    { status: 500 }
  )
}
```

### 3. Build Prompt
- Get style instructions
- Get style tokens
- Build system prompt (design guidelines)
- Build user prompt (data + rendering instructions)

### 4. Call AI Model
```typescript
const response = await generateText({
  model: google("gemini-2.0-flash"),
  temperature: 0.7,
  maxTokens: 4000,
  system: systemPrompt,
  prompt: userPrompt,
})
```

### 5. Extract & Clean Output
```typescript
let html = response.text.trim()
// Remove markdown code fences if present
html = html.replace(/^```html\n?/, "").replace(/\n?```$/, "")
```

### 6. Return Response
```typescript
return NextResponse.json({
  content: html,
  type,
  style,
  variation: 1,
})
```

## Client-Side Generation (/generate page)

### Generation Loop
```typescript
for (const type of selectedTypes) {
  for (const style of selectedStyles) {
    setCurrentStep(`Generating ${type} - ${style}`)
    
    const response = await fetch("/api/generate-document", {
      method: "POST",
      body: JSON.stringify({ type, formData, style })
    })
    
    const file: GeneratedFile = {
      id: `${type}-${style}`,
      type,
      style,
      variation: 1,
      filename: `${type}-${style}.html`,
      content: response.content,
      format: type === "resume" ? "pdf" : "html",
      size: calculateSize(response.content)
    }
    
    setGeneratedFiles(prev => [...prev, file])
    updateProgress()
  }
}
```

### Progress Tracking
```typescript
const totalFiles = selectedTypes.length * selectedStyles.length
const progress = (completedFiles / totalFiles) * 100
setProgress(progress)
```

## Error Handling

### Common Issues & Solutions

| Issue | Cause | Solution |
|-------|-------|----------|
| "Google API key not configured" | Missing env var | Set `GOOGLE_GENERATIVE_AI_API_KEY` |
| Markdown code fences in output | Gemini wrapping in ` ``` ` | Strip with regex |
| External font references | Prompt not enforced | Check STRICT_OUTPUT_CONSTRAINTS |
| JavaScript in output | Model confusion | Emphasize "NO <script> tags" in prompt |
| Colors in RGB format | Insufficient constraint | Enforce HEX-only in prompt |
| Layout broken on mobile | No responsive CSS | Add `width: 100%` and `max-width` |

### Error Response
```typescript
catch (error) {
  console.error("Generation error:", error)
  return NextResponse.json(
    { error: "Failed to generate document", details: error.message },
    { status: 500 }
  )
}
```

## Important Patterns

### Why Temperature = 0.7?
- Balances creativity (style variations) with consistency
- Too low (0.0): Identical output every time (boring)
- Too high (1.0): Erratic, inconsistent layouts

### Max Tokens = 4000
- Sufficient for most documents (resume ≈ 2-3k tokens)
- Prevents runaway generations
- Faster responses

### Model: gemini-2.0-flash
- Fast, efficient
- Good balance of quality and speed
- Cost-effective

## Common Tasks

### Adding a New Style
1. Add style to `StyleType` union in `lib/types.ts`
2. Add style metadata to `getStyleInstructions()`:
   ```typescript
   yourStyle: {
     systemPrompt: "Design philosophy...",
     designElements: "Visual elements..."
   }
   ```
3. Add style tokens to `getResumeStyleTokens()`, `getBusinessCardStyleTokens()`, etc.
4. Test with all document types
5. Verify colors are hex format
6. Check fonts are web-safe

### Modifying Document Format
1. Edit type-specific section in `POST` handler
2. Update system prompt with new requirements
3. Update user prompt with new data fields
4. Test HTML output
5. Verify styling is inline CSS only

### Improving Generation Quality
- **Better prompts**: Make instructions more specific
- **Better examples**: Include HTML examples in prompt
- **Better tokens**: Adjust colors to match style better
- **Better validation**: Strip unwanted markdown more aggressively

## Testing Checklist
- [ ] Resume generates with header and all sections
- [ ] Business card generates with compact layout
- [ ] Email signature generates with social links
- [ ] All 6 styles produce visually distinct outputs
- [ ] No `<style>` tags in output (inline CSS only)
- [ ] No `<script>` tags in output
- [ ] No external font references
- [ ] All colors are hex format (#RRGGBB)
- [ ] HTML validates (use W3C validator)
- [ ] Mobile preview looks good (100% width)
- [ ] Dark mode background works in email clients
- [ ] Error handling works (missing API key, network errors)

## Important Gotchas

⚠️ **Markdown Code Fences**: Gemini sometimes wraps HTML in ` ```html ` and ` ``` `. Must be stripped:
```typescript
html = html.replace(/^```html\n?/, "").replace(/\n?```$/, "")
```

⚠️ **CSS Gradient Syntax**: Use `linear-gradient()` or `radial-gradient()`, not shorthand:
```typescript
// ✅ Correct
style={{ backgroundImage: "linear-gradient(90deg, #7C3AED, #A855F7)" }}

// ❌ Wrong (won't work in inline style)
style={{ background: "purple gradient" }}
```

⚠️ **Width Constraints**: Email clients have max-width limits (usually 600-800px):
```html
<div style="max-width: 790px; margin: 0 auto; width: 100%;">
```

⚠️ **Font Fallbacks**: Always provide fallback fonts:
```html
<div style="font-family: Arial, Helvetica, sans-serif;">
```

## Performance Considerations

- **Parallel Requests**: Could call API for multiple documents in parallel (currently sequential)
- **Caching**: No caching for now (each generation fresh)
- **Rate Limiting**: Not implemented; consider if adding many users
