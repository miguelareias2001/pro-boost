# Domain 5: Payment Processing & Credit System

## Overview

Pro Boost uses a **credit-pack** pricing model. Users purchase credit packs (not individual documents). Each credit entitles the user to one resume evaluation plus one improved resume generation. Payment is processed via Stripe using PaymentIntents, and credits are tracked in signed JWTs stored as HttpOnly cookies.

## Key Files

| File | Purpose |
|------|---------|
| `lib/pricing.ts` | Credit pack definitions, price conversion helpers |
| `app/api/create-payment-intent/route.ts` | Creates Stripe PaymentIntent with CAPTCHA + rate limiting |
| `app/api/credits/confirm/route.ts` | 3-phase atomic credit claim, JWT minting |
| `app/api/credits/balance/route.ts` | Read credit balance (cross-checks Stripe) |
| `app/api/credits/recover/route.ts` | Recover lost credits via email + PaymentIntentId |
| `app/api/webhooks/stripe/route.ts` | Stripe webhook auto-mints on `payment_intent.succeeded` |
| `app/api/cron/cleanup-payment-intents/route.ts` | Hourly cron to cancel abandoned PaymentIntents |
| `lib/credits.ts` | JWT mint/verify/use, race-condition protection, balance check |
| `lib/credit-cookie.ts` | HttpOnly cookie helpers (`__Host-credit-token`) |
| `lib/consumed-tokens.ts` | KV-backed consumed-token tracking (24h TTL) |
| `lib/claim-lock.ts` | Distributed mint-lock (30s TTL) |
| `lib/stripe-credits.ts` | Stripe metadata backup, CAS writes, recovery |
| `lib/turnstile.ts` | Cloudflare Turnstile CAPTCHA verification |
| `lib/rate-limit.ts` | Vercel KV-backed fixed-window rate limiter |
| `lib/errors.ts` | `AppError` hierarchy, `handleApiError()` |

## Credit Packs

Defined in `lib/pricing.ts`:

| Pack | Credits | Price | Per-Credit | Savings |
|------|---------|-------|------------|---------|
| Trial | 1 | €2.00 | €2.00 | — |
| Starter | 3 | €5.99 | €2.00 | — |
| Standard | 10 | €17.99 | €1.80 | 10% |
| Professional | 25 | €39.99 | €1.60 | 20% |

All prices are in EUR. Stripe receives amounts in cents via `euroToCents()`.

## Payment Flow

```
User selects pack on / or /pricing
    ↓
Navigates to /checkout?pack=ID
    ↓
Checkout page: name + email + Stripe Elements CardElement + Turnstile CAPTCHA
    ↓
POST /api/create-payment-intent { packId, email, fullName }
    ↓
Turnstile verification → Rate limit checks → Stripe PaymentIntent created
    ↓
Returns { clientSecret, paymentIntentId }
    ↓
Client-side stripe.confirmCardPayment(clientSecret)
    ↓
On success: POST /api/credits/confirm { paymentIntentId }
    ↓
3-phase atomic claim → JWT minted → HttpOnly cookie set
    ↓
User redirected to /evaluate with valid credits
```

**Parallel path**: Stripe webhook (`POST /api/webhooks/stripe`) also auto-mints on `payment_intent.succeeded`.

## API: POST /api/create-payment-intent

### Request

```typescript
{
  packId: string      // "trial" | "starter" | "standard" | "professional"
  email: string       // Customer email
  fullName: string    // Customer name
}
```

### Turnstile CAPTCHA Verification

Before any payment logic, the `x-turnstile-token` header is verified via Cloudflare's siteverify API (`lib/turnstile.ts`):
- If `TURNSTILE_SECRET_KEY` is not configured → verification is **skipped** (dev mode)
- If token is missing or invalid → `400` with error message

### Rate Limits (3 tiers)

| Tier | Key | Limit | Window |
|------|-----|-------|--------|
| IP | `payment-intent:{ip}` | 5 requests | 60 seconds |
| Email | `payment-intent-email:{email}` | 3 requests | 300 seconds |
| Global | `payment-intent:global` | 100 requests | 60 seconds |

All rate limiting uses Vercel KV-backed fixed-window algorithm (`lib/rate-limit.ts`).

### Response (success)

```typescript
{
  clientSecret: string       // For client-side payment confirmation
  paymentIntentId: string    // Stripe PI ID (e.g., "pi_xxx")
}
```

### Stripe Metadata Written

The PaymentIntent is created with this metadata:

```typescript
metadata: {
  type: "credit_pack",
  pack_id: "standard",
  credits_total: "10",
  credits_used: "0",
  customer_email: "user@example.com",
  customer_name: "Jane Doe",
}
```

**No JWT is minted at this stage** — the token is minted only after payment confirmation.

## API: POST /api/credits/confirm

### Request

```typescript
{ paymentIntentId: string }
```

### 3-Phase Atomic Claim

This prevents double-claiming when the client confirm endpoint and Stripe webhook race:

**Phase 1 — Fast path check:**
```
if metadata.token_minted === "true" → already claimed → 409
```

**Phase 2 — In-memory lock:**
```
acquireMintLock(paymentIntentId)  // KV SETNX with 30s TTL
if lock not acquired → 409
```

**Phase 3 — Stripe CAS (Compare-And-Swap):**
```
write metadata.token_minted = "claiming:{randomUUID()}"
re-read PaymentIntent
if our claimId lost the race → 409
```

Only the race winner proceeds to mint the JWT.

### JWT Minting

After winning the CAS race:

```typescript
const creditToken = await mintCreditToken({
  purchaseId: paymentIntentId,
  email,
  packId,
  creditsTotal,
  creditsUsed: 0,
})
```

Then finalized in Stripe:
```typescript
await stripe.paymentIntents.update(paymentIntentId, {
  metadata: { token_minted: "true", credit_token: creditToken },
})
```

Lock is released in `finally` block.

### Response (success)

```typescript
{
  creditToken: string,
  balance: {
    total: 10,
    used: 0,
    remaining: 10,
  }
}
```

The JWT is also set as an HttpOnly cookie (`__Host-credit-token`).

## Credit JWT System (`lib/credits.ts`)

### Token Structure

| Field | Type | Description |
|-------|------|-------------|
| `purchaseId` | string | Stripe PaymentIntent ID (JWT subject) |
| `email` | string | Buyer email |
| `packId` | string | Credit pack ID |
| `creditsTotal` | number | Total credits in pack |
| `creditsUsed` | number | Credits consumed so far |
| `jti` | string | Unique token ID (for replay tracking) |

### Properties

- **Algorithm**: HS256 (using `jose` library)
- **Expiry**: 90 days
- **Secret**: `JWT_SECRET` environment variable
- **Validation**: Zod schema (`CreditTokenPayloadSchema`) validates payload shape + enforces `creditsUsed <= creditsTotal`

### Cookie Storage (`lib/credit-cookie.ts`)

| Property | Value |
|----------|-------|
| Name | `__Host-credit-token` |
| HttpOnly | `true` |
| Secure | `true` |
| SameSite | `Strict` |
| Path | `/` |
| Max-Age | 90 days |

### Dual Token Read

Token is read from two sources (cookie preferred):

```typescript
const token = getCreditCookie(req) ?? (() => {
  const authHeader = req.headers.get("Authorization")
  return authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : null
})()
```

### Consuming Credits (`useCredit()`)

1. Verify and decode the JWT
2. Check if this JTI was already consumed (KV lookup) → reject if replay
3. Cross-check Stripe metadata for `lastConsumedJti` and `creditsUsed`
4. If Stripe shows more credits used than JWT → use Stripe count (replay detection)
5. Increment `creditsUsed`, mint new JWT with new JTI
6. Mark old JTI as consumed in KV (`markConsumed` with 24h TTL)
7. Return new token + remaining count

## Race Condition Protection

### Consumed Tokens (`lib/consumed-tokens.ts`)

- Backend: Vercel KV
- Key: `consumed:{jti}`
- TTL: 24 hours
- Uses `SETNX` (set-if-not-exists) for atomicity
- Stores replacement JWT for race-condition recovery

### Claim Lock (`lib/claim-lock.ts`)

- Key: `lock:{paymentIntentId}`
- TTL: 30 seconds
- Catches same-instance races before Stripe CAS
- Always released in `finally` block

### Stripe Cross-Check (`lib/stripe-credits.ts`)

- `getStripeTokenState()`: returns `{ creditsUsed, lastConsumedJti }` from Stripe metadata
- `backupCreditUsage()`: CAS write — only writes if proposed `creditsUsed > current`
- Retry with exponential backoff (3 attempts, 100ms base delay)
- Stripe is the **authoritative** server-side counter; JWT is the fast client-side cache

## API: POST /api/webhooks/stripe

### Signature Verification

```
stripe.webhooks.constructEvent(body, signature, STRIPE_WEBHOOK_SECRET)
```

The raw body is read (not parsed JSON) to preserve signature integrity. Requires `STRIPE_WEBHOOK_SECRET` env var.

### Event Handling

Only `payment_intent.succeeded` with `metadata.type === "credit_pack"` is processed. All other events are acknowledged with `{ received: true }`.

### Auto-Minting

Same 3-phase atomic claim as `/api/credits/confirm`:
1. Fast path: check `token_minted === "true"`
2. Lock: `acquireMintLock()`
3. CAS: write claimId, re-read, verify won

On success, mints JWT and stores in Stripe metadata. Note: the webhook **does not** set the HttpOnly cookie (that's the confirm endpoint's job for browser clients). It stores the token in Stripe metadata for server-side recovery.

## API: POST /api/credits/recover

### Request

```typescript
{
  email: string
  paymentIntentId: string   // From Stripe receipt email, starts with "pi_"
}
```

### Rate Limit

5 requests per IP per hour.

### Recovery Logic

**Case 1 — Token never minted** (`token_minted !== "true"`):
Runs the full 3-phase atomic claim + mint (same as confirm). Handles stuck `claiming:` states.

**Case 2 — Token already minted** (`token_minted === "true"`):
Re-mints from Stripe metadata, preserving `credits_used`. Clamps corrupted values (`credits_used > credits_total`).

Both cases set the HttpOnly cookie and return:

```typescript
{
  creditToken: string,
  balance: { total, used, remaining },
  recovered: boolean   // true if recovered from stuck "claiming:" state
}
```

### Validation

- Email must match `metadata.customer_email` (normalized comparison)
- PaymentIntent must have `status: "succeeded"` and `type: "credit_pack"`

## API: GET /api/credits/balance

### Authentication

Reads token from `__Host-credit-token` cookie, falling back to `Authorization: Bearer` header.

### Response

```typescript
{
  total: number,
  used: number,
  remaining: number
}
```

Cross-checks Stripe metadata — if Stripe reports more `credits_used` than the JWT, the Stripe count is used.

## Cron: GET /api/cron/cleanup-payment-intents

- **Trigger**: Hourly via `vercel.json` cron schedule
- **Auth**: `Authorization: Bearer {CRON_SECRET}`
- **Behavior**: Cancels PaymentIntents in `requires_payment_method` state older than 1 hour
- **Response**: `{ success: true, cancelled: number }`

## Error Handling (`lib/errors.ts`)

### Error Hierarchy

| Class | Status | Public Message |
|-------|--------|---------------|
| `AuthError` | 401 | "Invalid or expired credit token. Please recover your credits." |
| `PaymentError` | 500 | "Payment processing error. Please try again later." |
| `QuotaError` | 503 | "API quota exceeded." |
| `ConfigurationError` | 500 | "Service configuration error." |

### `handleApiError()` Auto-Classification

1. If `AppError` → reuse its `internalId` and `publicMessage`
2. If Stripe SDK error → payment message (500)
3. If JWT error (`ERR_JWT*` codes) → auth message (401)
4. If quota/rate-limit keywords → quota message (503)
5. Otherwise → generic 500

**Internal details** (Stripe IDs, JTI values, pack IDs) are **never** sent to the client. Each error gets a unique `internalId` for log correlation.

## Environment Variables

| Variable | Context | Purpose |
|----------|---------|---------|
| `STRIPE_SECRET_KEY` | Server | Stripe API access |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Client | Stripe Elements |
| `STRIPE_WEBHOOK_SECRET` | Server | Webhook signature verification |
| `JWT_SECRET` | Server | HS256 signing key for credit tokens |
| `TURNSTILE_SECRET_KEY` | Server | CAPTCHA verification (optional for dev) |
| `CRON_SECRET` | Server | Cron endpoint authentication |
| `KV_REST_API_URL` | Server | Vercel KV for rate limiting + consumed tokens |
| `KV_REST_API_TOKEN` | Server | Vercel KV auth |

## Security Considerations

- **No raw card data**: Stripe Elements handles PCI compliance
- **Turnstile CAPTCHA**: Prevents automated payment abuse
- **3-phase atomic claim**: Prevents double-credit minting across concurrent requests
- **CSRF protection**: Double-submit cookie on all mutating API requests (excluded: webhooks, cron)
- **Rate limiting**: Multi-tier (IP, email, global) via Vercel KV
- **HttpOnly + Secure + SameSite=Strict cookies**: Prevents XSS and CSRF token theft
- **Race condition protection**: KV consumed-tokens + claim locks + Stripe CAS
