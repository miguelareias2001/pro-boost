# Domain 1: Document Selection

## Overview
The Document Selection phase is entry point of Pro Boost's workflow. Users land on the home page and choose which documents they want to generate (resume, business card, email signature).

## Files Involved
- **`app/page.tsx`**: Main home page component
- **`lib/types.ts`**: `DocumentType`, `DocumentOption` type definitions

## Key Concepts

### Document Types
Pro Boost supports three document types:

```typescript
type DocumentType = "resume" | "business-card" | "email-signature"
```

Each document has pricing, format, and features defined in `documentOptions` array:

| Type | Price | Format | Key Features |
|------|-------|--------|-------------|
| Resume | €4.99 | PDF | ATS-friendly, Professional layouts, Customizable |
| Business Card | €3.99 | HTML | Modern designs, Print-ready, Contact optimized |
| Email Signature | €3.99 | HTML | Email client compatible, Branding, Social links |

### Bundle Pricing
- **Complete Bundle**: All 3 documents = €7.99 (saves €3.98 = 30% off)
- Individual prices apply when selecting fewer than 3 documents

## Data Flow

### Input
- User clicks checkboxes to select documents
- Component maintains `selectedTypes: DocumentType[]` state

### Output
- Selected types encoded as URL query parameters: `?types=resume&types=business-card`
- Navigation to `/form` page with selected types

## Implementation Details

### State Management
```typescript
const [selectedTypes, setSelectedTypes] = useState<DocumentType[]>([])

const handleTypeToggle = (type: DocumentType) => {
  setSelectedTypes((prev) => 
    prev.includes(type) 
      ? prev.filter((t) => t !== type) 
      : [...prev, type]
  )
}
```

### Price Calculation
```typescript
const calculateTotal = () => {
  if (selectedTypes.length === 3) return 7.99 // Bundle discount
  return selectedTypes.reduce((total, type) => {
    const option = documentOptions.find((opt) => opt.id === type)
    return total + (option?.price || 0)
  }, 0)
}
```

### Navigation with Query Parameters
```typescript
const handleContinue = () => {
  const params = new URLSearchParams()
  selectedTypes.forEach((type) => params.append("types", type))
  router.push(`/form?${params.toString()}`)
}
```

## UI Components

### Document Cards
- **Visual Feedback**: Selected cards show blue ring, gradient background, and active checkboxes
- **Hover Effects**: `-translate-y-1` transform, shadow increase
- **Responsive**: 3-column grid on large screens, stacks on mobile

### Features Display
- Each document option shows feature bullets with blue dot indicators
- Icons from lucide-react (FileText, CreditCard, Mail)

### Bundle Promotion
- Green banner appears when all 3 documents selected
- Shows savings amount and includes Package icon
- Encourages complete bundle selection

## Theming
- Uses gradient backgrounds (`from-blue-50 via-indigo-50 to-purple-50`)
- Dark mode support via `next-themes` (dark: variants)
- Theme toggle in top-right corner

## Important Patterns

### Query Parameter Handling
✅ **Correct**: Use `URLSearchParams` for building param strings:
```typescript
const params = new URLSearchParams()
selectedTypes.forEach((type) => params.append("types", type))
```

### Validation
⚠️ **Gotcha**: Empty selection check on `handleContinue`:
```typescript
if (selectedTypes.length === 0) return // Prevent empty submission
```

## Common Tasks

### Adding a New Document Type
1. Add to `DocumentType` union in `lib/types.ts`
2. Create `DocumentOption` object with id, title, price, format, features
3. Add to `documentOptions` array in `app/page.tsx`
4. Update bundle discount logic if needed
5. Add corresponding form fields in `app/form/page.tsx`

### Modifying Document Pricing
Edit to `DocumentOption.price` field and update bundle calculation if needed.

### Changing Bundle Discount
Update `calculateTotal()` function and the displayed savings in the bundle card.

## Testing Checklist
- [ ] Can select individual documents
- [ ] Can select multiple documents
- [ ] Bundle discount (€7.99) appears when all 3 selected
- [ ] Can deselect documents
- [ ] Navigate to form with correct query parameters
- [ ] Dark mode styling works correctly
- [ ] Mobile layout stacks properly

*Last Updated: 2026-01-27 to sync pricing with actual implementation (€4.99, €3.99)*
