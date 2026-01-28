# Domain 3: Style Selection

## Overview
Style Selection allows users to choose visual designs for their documents. Each document type can be rendered in up to 6 different styles, providing visual variety while maintaining professional quality.

## Files Involved
- **`app/styles/page.tsx`**: Style selection component (245 lines)
- **`lib/types.ts`**: `StyleType` type definition

## Supported Styles

```typescript
type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"
```

### Style Characteristics

| Style | Primary Color | Design Philosophy | Best For |
|-------|---------------|-------------------|----------|
| **Modern** | #3B82F6 (Blue) | Clean, contemporary, minimalist | Tech professionals, startups |
| **Classic** | #1F2937 (Dark Gray) | Elegant, traditional, formal | Executives, lawyers, consultants |
| **Creative** | #7C3AED (Purple) | Colorful, innovative, playful | Creative professionals, designers |
| **Minimal** | #111111 (Black) | Ultra-clean, monochrome, restrained | Minimalists, designers, artists |
| **Corporate** | #1E3A8A (Navy) | Professional, structured, authoritative | Corporate, finance, executive |
| **Vibrant** | #DC2626 (Red) | Energetic, bold, expressive | Sales, marketing, outgoing professionals |

### Style Metadata
```typescript
const STYLE_META: Record<StyleType, {
  name: string
  primary: string        // Main color (hex)
  secondary: string      // Supporting color (hex)
  accent: string        // Highlights and details
  bg: string            // Background color (hex)
}>
```

Each style has:
- **Primary Color**: Main brand color
- **Secondary Color**: Supporting color
- **Accent Color**: Highlights and details
- **Background**: Preview background

## Data Flow

### Input
- FormData from localStorage (from previous step)
- Selected document types from URL params
- User selects up to 3 styles

### Processing
- User selects styles for their documents
- System tracks selected styles in state
- User can see real-time previews

### Output
- Save selected styles to localStorage: `localStorage.setItem("selectedStyles", JSON.stringify(selectedStyles))`
- Navigate to `/checkout` with selected info
- Total cost calculated: `documentCount × selectedStyleCount × basePrice`

## Max Styles Constraint

```typescript
const MAX_STYLES = 3
```

**Why 3 styles?** 
- Limits API costs (fewer AI generations)
- Gives users variety without overwhelming options
- Keeps generation time reasonable
- Reduces file count in final download

Implementation:
```typescript
const canAddMore = selectedStyles.length < MAX_STYLES
const handleStyleToggle = (style: StyleType) => {
  if (selectedStyles.includes(style)) {
    // Remove
    setSelectedStyles(prev => prev.filter(s => s !== style))
  } else if (selectedStyles.length < MAX_STYLES) {
    // Add only if under max
    setSelectedStyles(prev => [...prev, style])
  }
}
```

## Preview Components

Each style shows a live preview for different document types:

### Resume Preview
```tsx
function ResumePreview({ 
  primary, 
  secondary, 
  accent, 
  bg,
  serif = false 
}) {
  // Shows: header bar, name, content blocks, skills grid

  // Header with name and contact
  <div style="background: {primary}; color: white; padding: 20px;">
    <h1>Your Name</h1>
    <p>Senior Developer</p>
  </div>

  // Skills grid
  <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
    <div>React</div>
    <div>TypeScript</div>
    <div>Next.js</div>
  </div>
</div>
```

### Business Card Preview
```tsx
function BusinessCardPreview({ primary, secondary, accent }) {
  // Shows: company name, role, contact info
  // Horizontal card layout

  return (
    <div style="background: white; border-radius: 12px; padding: 24px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); width: 320px;">
      <div style="background: {primary}; color: white; padding: 12px; border-radius: 8px 8px 0 0;">
        <h3>Acme Corp</h3>
        <p style="margin: 0;">Jane Doe</p>
        <p style="margin: 4px 0 0;">Senior Developer</p>
        <p style="color: rgba(255,255,255,0.8); font-size: 14px;">jane@acme.com</p>
        <p style="color: rgba(255,255,255,0.6); font-size: 12px;">+351 916 4567</p>
      </div>
    </div>
  )
}
```

## Cost Calculation

### Formula
```
Total Cost = Base Price × Document Count × Style Count

Example:
- Resume (€4.99) + Business Card (€3.99) = €8.98 base
- 2 styles selected
- Total = €8.98 × 2 = €17.96
```

### Special Cases
- **Single document, 1 style**: €4.99 (resume) or €3.99 (business card/email sig)
- **Bundle (3 docs), 1 style**: €7.99 (all 3 at discount)
- **1 document, 3 styles**: €4.99 × 3 = €14.97 (resume) or €3.99 × 3 = €11.97 (others)
- **Bundle (3 docs), 3 styles**: €7.99 × 3 = €23.97

## Common Tasks

### Adding a New Style
1. Add to `StyleType` union in `lib/types.ts`
2. Create entry in `STYLE_META` with colors and design philosophy
3. Add style-specific instructions to `getStyleInstructions()` in AI generation route
4. Ensure previews use correct color tokens
5. Test that new style appears in selection UI

### Modifying Style Colors
Edit `STYLE_META`:
```typescript
modern: { 
  name: "Modern", 
  primary: "#3B82F6", // Change this
  secondary: "#2563EB",
  accent: "#93C5FD",
  bg: "#F8FAFF"
}
```
Then update corresponding prompt in `app/api/generate-document/route.ts`.

### Changing Max Styles
Modify `const MAX_STYLES = 3` and update:
- UI messages about limits
- Cost calculations
- AI generation loop logic in `/generate` page

## Important Patterns

### Preview Accuracy
Previews show style intent but actual generated documents may vary slightly due to AI interpretation.

### Style Count Validation
Must prevent navigation with 0 styles selected:
```typescript
if (selectedStyles.length === 0) {
  showError("Select at least one style")
  return
}
```

## Testing Checklist
- [ ] All 6 styles display correctly
- [ ] Can select/deselect styles
- [ ] Cannot select more than 3 styles
- [ ] Previews show correct colors for each style
- [ ] Preview components display for all document types
- [ ] Cost calculation updates with style count
- [ ] Styles saved to localStorage correctly
- [ ] Continue button validates style selection
- [ ] Back button returns to form with selections
- [ ] Responsive design works on mobile
- [ ] Dark mode styling correct

## Important Gotchas

⚠️ **localStorage Key Consistency**: Must match exactly between pages:
- Written here: `"selectedStyles"`
- Read in `/generate`: `localStorage.getItem("selectedStyles")`

⚠️ **Color Format**: Always use hex colors (`#RRGGBB`), never:
- RGB/RGBA format
- Named colors
- CSS variables in inline styles

⚠️ **Preview Accuracy**: Previews show style intent but actual generated documents may vary slightly due to AI interpretation.

⚠️ **Style Count Validation**: Must prevent navigation with 0 styles selected:
```typescript
if (selectedStyles.length === 0) {
  showError("Select at least one style")
  return
}
```

*Last Updated: 2026-01-27 to sync pricing with actual implementation*
