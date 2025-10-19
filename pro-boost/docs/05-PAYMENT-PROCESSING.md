# Domain 5: Payment Processing

## Overview
Payment Processing handles the financial transactions using Stripe. This domain bridges the gap between document generation and checkout, collecting payment for the selected documents and styles.

## Files Involved
- **`app/api/create-payment-intent/route.ts`**: Stripe payment intent creation
- **`app/checkout/page.tsx`**: Checkout UI with Stripe Elements (319 lines)
- **`lib/types.ts`**: `PaymentIntentRequest` type

## Stripe Integration

### Configuration

```typescript
// App-wide Stripe setup
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)

// Payment intent creation uses Secret Key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-08-27.basil",
})
```

### Environment Variables Required
- **Public**: `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (frontend)
- **Secret**: `STRIPE_SECRET_KEY` (backend only)

## Payment Flow

```
User selects documents & styles
    ↓
/checkout page loads with Stripe Elements
    ↓
User enters card details
    ↓
POST /api/create-payment-intent
    ↓
Stripe creates PaymentIntent
    ↓
Returns clientSecret
    ↓
stripe.confirmCardPayment(clientSecret)
    ↓
Stripe processes payment
    ↓
Success: Redirect to /generate
    ↓
Error: Show error message
```

## API Endpoint: POST /api/create-payment-intent

### Request Interface
```typescript
interface PaymentIntentRequest {
  amount: number              // In cents (500 = €5.00)
  types: DocumentType[]       // Selected documents
  styles: StyleType[]         // Selected styles
  formData: FormData           // Customer info
}
```

### Implementation
```typescript
export async function POST(req: NextRequest) {
  // 1. Validate Stripe is configured
  if (!stripe) {
    return NextResponse.json(
      { error: "Stripe API key not configured..." },
      { status: 500 }
    )
  }

  // 2. Parse request
  const { amount, types, styles, formData }: PaymentIntentRequest = await req.json()

  // 3. Validate parameters
  if (!amount || !types || !formData) {
    return NextResponse.json(
      { error: "Missing required parameters..." },
      { status: 400 }
    )
  }

  // 4. Create PaymentIntent
  const paymentIntent = await stripe.paymentIntents.create({
    amount,                    // In cents
    currency: "eur",           // Always EUR
    metadata: {
      types: JSON.stringify(types),
      styles: JSON.stringify(styles),
      customerName: formData.fullName,
      customerEmail: formData.email,
    },
  })

  // 5. Return client secret
  return NextResponse.json({
    clientSecret: paymentIntent.client_secret,
  })
}
```

## Currency & Amounts

### EUR Currency (Always)
All amounts are in EUR and stored as **cents**:

| Amount | Display | Cents |
|--------|---------|-------|
| €5.00 | €5 | 500 |
| €2.00 | €2 | 200 |
| €7.00 (Bundle) | €7 | 700 |

### Price Calculation
```typescript
// In checkout page
const calculateTotal = (): number => {
  let total = 0
  
  documentOptions.forEach(option => {
    if (selectedTypes.includes(option.id)) {
      total += option.price
    }
  })
  
  // Multiply by number of styles
  total *= selectedStyles.length
  
  // Convert to cents for Stripe
  return total * 100
}
```

## Checkout Page Structure

### Order Summary Section
Displays:
- Selected documents with icons and prices
- Selected styles with color previews
- Cost breakdown: subtotal, taxes (if applicable), total
- Real-time total calculation

### Payment Form Section

#### Stripe Elements (Card Input)
```tsx
<CardElement 
  options={{ hidePostalCode: true }}
  className="p-3 border rounded-lg"
/>
```

Features:
- Secure card field (PCI compliant)
- Real-time validation
- Automatic card type detection
- Mobile-friendly

#### Form Submission
```typescript
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault()
  setLoading(true)
  
  // 1. Create payment intent
  const res = await fetch("/api/create-payment-intent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ amount, types, styles, formData }),
  })
  const { clientSecret } = await res.json()
  
  // 2. Get card element
  const cardElement = elements?.getElement(CardElement)
  
  // 3. Confirm payment
  const result = await stripe?.confirmCardPayment(clientSecret, {
    payment_method: {
      card: cardElement,
      billing_details: {
        name: formData?.fullName,
        email: formData?.email,
      },
    },
  })
  
  // 4. Handle result
  if (result?.error) {
    setError(result.error.message)
  } else if (result?.paymentIntent?.status === "succeeded") {
    // Redirect to generation
    window.location.href = `/generate?types=${types.join("&types=")}`
  }
}
```

## State Management

### Form State
```typescript
const [loading, setLoading] = useState(false)
const [error, setError] = useState<string | null>(null)
const [success, setSuccess] = useState(false)
```

### Data Retrieval
```typescript
// From URL params
const searchParams = useSearchParams()
const selectedTypes = searchParams.getAll("types") as DocumentType[]
const selectedStyles = searchParams.getAll("styles") as StyleType[]

// From localStorage
const formData = JSON.parse(localStorage.getItem("formData") || "{}")
```

## Error Handling

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| "Stripe API key not configured" | `STRIPE_SECRET_KEY` missing | Add to `.env.local` |
| "Card number is incomplete" | User didn't finish card input | Wait for validation, then retry |
| "Card declined" | Payment processor rejected | Try different card or check funds |
| "Missing required parameters" | Request data incomplete | Verify formData sent correctly |

### Error Display
```typescript
{error && (
  <Alert variant="destructive">
    <AlertCircle className="h-4 w-4" />
    <AlertDescription>{error}</AlertDescription>
  </Alert>
)}
```

## Success Flow

After successful payment:
1. Set `success = true` to show success UI
2. Small delay (2 seconds) to let user see success message
3. Redirect to `/generate?types=resume&types=business-card`
4. Generation starts automatically

```typescript
if (result?.paymentIntent?.status === "succeeded") {
  setSuccess(true)
  setTimeout(() => {
    window.location.href = `/generate?${params.toString()}`
  }, 2000)
}
```

## Security Considerations

### PCI Compliance
- **Stripe Elements**: PCI DSS Level 1 compliant
- **No raw card data**: Card details never touch your server
- **Secure transmission**: All data encrypted in transit

### HTTPS Requirement
- **Production**: Must use HTTPS for Stripe to work
- **Development**: `http://localhost:3000` allowed

### Secret Key Protection
- **Never expose** `STRIPE_SECRET_KEY` to frontend
- **Environment variable only**: Set in `.env.local` (gitignored)
- **Backend API calls**: Payment intent created server-side

### Metadata Security
```typescript
// Safe to store in metadata (not sensitive)
metadata: {
  types: JSON.stringify(types),           // Document types
  styles: JSON.stringify(styles),         // Styles
  customerName: formData.fullName,        // Just name
  customerEmail: formData.email,          // Just email
}

// Should NOT be in metadata:
// - Card information
// - Banking details
// - Personal ID numbers
```

## UI Components

### Document Summary
```tsx
<Card>
  <CardHeader>
    <CardTitle>Order Summary</CardTitle>
  </CardHeader>
  <CardContent>
    {/* List of selected documents with prices */}
    {/* List of selected styles */}
    <Separator />
    <div className="text-lg font-bold">Total: €{total}</div>
  </CardContent>
</Card>
```

### Payment Form
```tsx
<form onSubmit={handleSubmit}>
  <CardElement options={{ hidePostalCode: true }} />
  <Button type="submit" disabled={loading}>
    {loading ? <Loader2 className="animate-spin" /> : "Pay Now"}
  </Button>
</form>
```

### Trust Badges
- Lock icon (Shield) indicating secure payment
- Stripe branding
- "Secure checkout" message
- Processing time estimate

## Important Patterns

### Why "confirmCardPayment"?
This older API is used instead of `confirmPayment()` for compatibility. Modern code might use:
```typescript
await stripe.confirmPayment({
  elements,
  clientSecret,
  confirmParams: {
    return_url: `${window.location.origin}/generate`,
  }
})
```

### Idempotency
Stripe automatically prevents duplicate charges within 24 hours using idempotency keys. Retrying failed payments is safe.

### Test Cards
For development, use Stripe test cards:
- **Success**: `4242 4242 4242 4242`
- **Decline**: `4000 0000 0000 0002`
- **CVC**: Any 3 digits
- **Date**: Any future date

## Common Tasks

### Changing Prices
Edit `DocumentOption.price` in `app/page.tsx`:
```typescript
const documentOptions: DocumentOption[] = [
  {
    id: "resume",
    price: 5,      // Change from 5 to new amount (in euros)
    // ...
  }
]
```

Price will automatically flow through:
1. Home page display
2. Cost calculation
3. Checkout summary
4. Payment intent creation

### Changing Currency
⚠️ **Not recommended mid-project**, but if needed:
1. Change `currency: "eur"` to `currency: "usd"` in payment intent creation
2. Update all display labels (€ to $)
3. Update documentation
4. Notify users about currency change
5. Test with Stripe test account in new currency

### Adding Discounts/Coupons
1. Add discount calculation logic before `calculateTotal()`
2. Pass discount to payment intent as `metadata`
3. Display discount in order summary
4. Consider using Stripe Coupon API for persistent discounts

### Handling Failed Payments

User experience:
1. Error message displayed
2. Card remains in form for correction
3. User can retry without re-entering data
4. No multiple charges (Stripe prevents this)

## Testing Checklist
- [ ] Stripe keys configured in `.env.local`
- [ ] Card element displays and validates
- [ ] Test payment succeeds with `4242...` card
- [ ] Test payment fails with `4000...` card
- [ ] Error messages display correctly
- [ ] Success message shows before redirect
- [ ] Correct total calculated (docs × styles)
- [ ] EUR currency symbol displays
- [ ] Mobile layout responsive
- [ ] Dark mode styling correct
- [ ] Order summary accurate
- [ ] Can go back to previous steps

## Important Gotchas

⚠️ **Missing Environment Variables**: 
- Missing `STRIPE_SECRET_KEY`: 500 error on payment attempt
- Missing `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`: Stripe not initialized on client

⚠️ **Card Validation**: CardElement has built-in validation but you must call `getElement()` to verify data exists before submission.

⚠️ **Amount in Cents**: Easy mistake to forget:
```typescript
// ✅ Correct: €5 = 500 cents
amount: 5 * 100

// ❌ Wrong: Will charge €500
amount: 5
```

⚠️ **Redirect Timing**: If redirect happens too fast, success message doesn't show. Use `setTimeout()` for UX.

⚠️ **Test Mode**: Stripe has separate test and live keys. Ensure you're using test keys during development.
