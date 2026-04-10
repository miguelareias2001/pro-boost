# Domain 3: Style System

## Overview

Pro Boost uses a style system to apply different visual themes to generated resumes. Unlike the previous multi-step selection flow, styles are now auto-applied in the primary workflow — defaulting to `"modern"`. Six styles are available, each with distinct design tokens that influence both AI-generated HTML and client-side PDF rendering.

## Files Involved

- **`app/api/generate-document/route.ts`**: Style token definitions, AI prompt construction
- **`app/generate/page.tsx`**: Style loading from localStorage, jsPDF theme application
- **`lib/types.ts`**: `StyleType` definition

## Key Concepts

### StyleType

```typescript
type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"
```

### Auto-Selection in Primary Flow

In the primary evaluation → generation workflow:

1. User evaluates resume on `/evaluate`
2. User clicks "Generate Improved Resume" → navigates to `/generate`
3. The generate page loads `selectedStyles` from localStorage (default: `["modern"]`)
4. Auto-starts generation for each selected style

Users do not visit a separate style selection page as part of the primary flow.

### Legacy Styles Page

The route `/styles` still exists for direct access but is **not** part of the primary user journey. It allows users to browse and select styles, saving them to localStorage for the generate page to read.

## Six Style Definitions

Each style is defined by design tokens in `app/api/generate-document/route.ts`. These tokens are embedded into the AI prompt to guide HTML generation, and they also correspond to jsPDF rendering themes on the client.

| Style | Font Stack | Header Background | Accent | Corner Radius | Section Title Case |
|---|---|---|---|---|---|
| **modern** | Arial, sans-serif | `#3B82F6` (blue) | `#2563EB` | `12px` | `uppercase` |
| **classic** | Times New Roman, serif | `#FFFFFF` (white) | `#1F2937` | `0px` | `title` |
| **creative** | Arial, sans-serif | `linear-gradient(#7C3AED→#A855F7)` (purple gradient) | `#7C3AED` | `16px` | `uppercase` |
| **minimal** | Helvetica, sans-serif | `#FFFFFF` (white) | `#6B7280` | `4px` | `uppercase` |
| **corporate** | Arial, sans-serif | `#1E3A8A` (navy) | `#3730A3` | `10px` | `uppercase` |
| **vibrant** | Arial, sans-serif | `linear-gradient(#DC2626→#EA580C)` (red-orange gradient) | `#EA580C` | `14px` | `uppercase` |

### Design Token Structure

```typescript
interface StyleTokens {
  fontStack: string           // e.g., "Arial, Helvetica, sans-serif"
  headerBg: string            // Hex color or CSS gradient
  headerText: string          // Header text color (typically "#FFFFFF")
  text: string                // Body text color
  accent: string              // Section headings and highlights
  subtle: string              // Background tints and badges
  separator: string           // Divider lines
  cornerRadius: string        // Border radius for cards/sections
  sectionTitleCase: string    // "uppercase" or "title"
}
```

## How Styles Influence AI Generation

When the generation API receives a style parameter, it:

1. Looks up the style's design tokens via `getResumeStyleTokens(style)`
2. Embeds the tokens into the AI prompt with explicit instructions
3. The AI (Qwen 3.5-9B) generates HTML that applies these tokens as inline CSS

Example token embedding in the prompt:

```
Style: modern
- Font: Arial, Helvetica, sans-serif
- Header: background #3B82F6, text #FFFFFF
- Accent color: #2563EB (section titles, links)
- Corner radius: 12px (rounded elements)
- Section titles: UPPERCASE
```

The AI is constrained to produce inline CSS only — no `<style>` tags, no external assets.

## How Styles Influence PDF Rendering

The generate page (`app/generate/page.tsx`) applies jsPDF themes when converting HTML to PDF:

1. AI returns HTML content for each style
2. Client-side code renders HTML in a sandboxed iframe (`srcdoc`)
3. jsPDF converts the HTML to PDF with style-specific adjustments

There are 6 jsPDF themes corresponding to the 6 styles, ensuring the PDF output matches the visual intent.

## Data Flow

```
Generate page loads
  → Reads selectedStyles from localStorage (default: ["modern"])
  → Reads formData from localStorage (populated by evaluation's extractedData)
  → Reads evaluationSummary from localStorage
  → Verifies credit balance (redirects to /evaluate if invalid)
  → For each style:
      POST /api/generate-document { type: "resume", formData, style, evaluationContext }
      → AI generates HTML
      → Client converts HTML to PDF via jsPDF
      → Preview in sandboxed iframe (srcdoc)
      → Download button
```

## Common Tasks

### Adding a New Style

1. Add the style name to the `StyleType` union in `lib/types.ts`
2. Add style tokens to `getResumeStyleTokens()` in `app/api/generate-document/route.ts`
3. Add style-specific AI prompt instructions in the generation route
4. Add the corresponding jsPDF theme in `app/generate/page.tsx`
5. Optionally add the style to the legacy `/styles` page preview

### Modifying Style Tokens

Edit the style's token object in `getResumeStyleTokens()` within `app/api/generate-document/route.ts`:

```typescript
modern: {
  fontStack: "Arial, Helvetica, sans-serif",
  headerBg: "#3B82F6",
  headerText: "#FFFFFF",
  text: "#111827",
  accent: "#2563EB",
  subtle: "#E5E7EB",
  separator: "#CBD5E1",
  cornerRadius: "12px",
  sectionTitleCase: "uppercase"
}
```

Then verify the corresponding jsPDF theme in the generate page matches.

### Changing the Default Style

The default style is `["modern"]`, set when no `selectedStyles` exist in localStorage. To change:

```typescript
const selectedStyles = JSON.parse(localStorage.getItem("selectedStyles") || '["modern"]')
```

Change `"modern"` to the desired default style name.

## Testing Checklist

- [ ] Default style loads as "modern" when no localStorage data exists
- [ ] All 6 styles produce visually distinct AI-generated HTML
- [ ] Style tokens (colors, fonts, radius) appear correctly in generated output
- [ ] jsPDF themes produce readable PDFs for each style
- [ ] Creative style gradient renders correctly
- [ ] Vibrant style gradient renders correctly
- [ ] Classic style uses serif font
- [ ] Minimal style has subdued colors and small radius
- [ ] Corporate style uses navy header
- [ ] Sandboxed iframe preview matches PDF output

---

*Last Updated: April 2026*
