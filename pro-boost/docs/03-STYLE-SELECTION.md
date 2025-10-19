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
  secondary: string      // Secondary color (hex)
  accent: string        // Accent color (hex)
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
- Document types parsed from `useSearchParams()`

### Processing
- User selects up to 3 styles for their documents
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
  // Uses style colors inline
  // Demonstrates layout structure
}
```

### Business Card Preview
```tsx
function BusinessCardPreview({ 
  primary, 
  secondary, 
  accent, 
  serif = false 
}) {
  // Shows: 16:9 aspect ratio (screen preview)
  // Demonstrates: name, title, contact icons
  // Uses gradient backgrounds
}
```

### Email Signature Preview
```tsx
function EmailSignaturePreview({ 
  primary, 
  secondary, 
  accent, 
  serif = false 
}) {
  // Shows: inline email signature format
  // Demonstrates: avatar, name, social icons
  // Compact horizontal layout
}
```

## State Management

### Style Selection State
```typescript
const [selectedStyles, setSelectedStyles] = useState<StyleType[]>([])
const [isLoading, setIsLoading] = useState(false)

// Filter styles to show only those for selected documents
const visibleStyles = useMemo(() => {
  // Some styles may not apply to all document types
  return allStyles.filter(s => isApplicableToDocuments(s, selectedTypes))
}, [selectedTypes])
```

## UI Layout

### Style Cards
- Grid layout (responsive: 2-3 columns)
- Each card shows:
  - Style name and badge
  - Live preview for first selected document type
  - Selection checkbox/indicator
  - Check mark when selected
  - Visual highlight (ring) when selected

### Selection Indicator
- Blue ring when selected
- Check icon appears
- "Selected" badge
- Disabled state if max styles reached

### Cost Display
- Shows total cost breakdown
- Updates dynamically based on selections
- Formula: `basePrice × documentCount × styleCount`

## Important Patterns

### Color Consistency
All preview colors use **hex values only**, no named colors:
```tsx
style={{ backgroundColor: "#3B82F6" }} // ✅ Correct
style={{ backgroundColor: "blue" }}     // ❌ Wrong
```

### Responsive Previews
Previews adapt based on document type:
```typescript
const getPreviewComponent = (docType: DocumentType) => {
  switch(docType) {
    case "resume": return <ResumePreview {...colors} />
    case "business-card": return <BusinessCardPreview {...colors} />
    case "email-signature": return <EmailSignaturePreview {...colors} />
  }
}
```

### Persistence Pattern
Styles saved to localStorage before navigation:
```typescript
const handleCheckout = () => {
  localStorage.setItem("selectedStyles", JSON.stringify(selectedStyles))
  router.push(`/checkout?...`)
}
```

## Navigation Flow

### Back Button
Returns to `/form` page, preserving styles in localStorage if needed.

### Continue to Checkout
1. Validates at least 1 style selected
2. Saves `selectedStyles` to localStorage
3. Navigates to `/checkout` with price info
4. Shows payment form

## Cost Calculation

### Formula
```
Total Cost = Base Price × Document Count × Style Count

Example:
- Resume (€5) + Business Card (€2) = €7 base
- 2 styles selected
- Total = €7 × 2 = €14
```

### Special Cases
- **Single document, 1 style**: €5 (resume) or €2 (business card/signature)
- **Bundle (3 docs), 3 styles**: €7 × 3 = €21
- **1 of each, 1 style**: €5 + €2 + €2 = €9

## Common Tasks

### Adding a New Style
1. Add to `StyleType` union in `lib/types.ts`
2. Create entry in `STYLE_META` with colors and design philosophy
3. Add style-specific instructions to `getStyleInstructions()` in AI generation route
4. Ensure AI prompt includes style tokens
5. Test previews in this page
6. Verify AI output matches style intent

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

## Testing Checklist
- [ ] All 6 styles display correctly
- [ ] Can select/deselect styles
- [ ] Cannot select more than 3 styles
- [ ] Previews show correct colors for each style
- [ ] Cost calculation updates with selections
- [ ] Back button returns to form
- [ ] Styles saved to localStorage
- [ ] Continue button validates at least 1 style selected
- [ ] Responsive design works on mobile
- [ ] Dark mode styling correct
- [ ] Preview components display for all document types
