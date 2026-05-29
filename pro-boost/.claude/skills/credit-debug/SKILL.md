---
name: credit-debug
description: Diagnose credit balance issues for pro-boost. Decodes JWT cookie claims, compares against Stripe PaymentIntent metadata, checks KV JTI replay store, and checks mint lock state. Use when a user reports wrong credit count, "token already consumed" errors, or credits not appearing after payment.
---

When invoked, work through ALL steps in order and report findings at each.

## Step 1: Decode the JWT Cookie

Read `lib/credits.ts` and `lib/credit-cookie.ts` to understand the cookie name and JWT structure.

The cookie is named `__Host-credit-token`. Ask the user to paste the raw cookie value, or check the current session.

Decode the JWT payload (base64url, not encrypted) and extract:
- `purchaseId` — Stripe PaymentIntent ID (starts with `pi_`)
- `email`
- `packId` — one of: trial, starter, standard, professional
- `creditsTotal` — expected total for the pack
- `creditsUsed` — how many consumed
- `jti` — unique token ID for replay prevention
- `exp` — expiry timestamp (convert to human-readable)

Report: Is the JWT expired? Does creditsTotal match packId? What is creditsUsed?

## Step 2: Cross-Check Stripe

Using `purchaseId` from Step 1, look up the Stripe PaymentIntent.

Check `app/api/webhooks/stripe/route.ts` and `lib/stripe-credits.ts` to understand stored metadata.

Look for in the PaymentIntent metadata:
- `credits_used` — Stripe's authoritative consumed count
- `last_consumed_jti` — JTI of last successful consumption
- `pack_id` — should match JWT packId
- `credits_total` — should match JWT creditsTotal

**Stripe is authoritative.** If JWT.creditsUsed ≠ Stripe.credits_used, trust Stripe.

Report: Do values match? If not, which is higher and by how much?

## Step 3: Check KV JTI Replay Store

Read `lib/consumed-tokens.ts` to understand the KV key format.

The JTI from Step 1 should be checked against the KV store. If marked consumed, a new JWT should have been issued.

Report: Is the current JTI in the consumed-tokens store? What was the TTL (should be 24h)?

## Step 4: Check Mint Lock

Read `lib/claim-lock.ts` to understand the lock key format.

Check if there is an active mint lock for the `purchaseId`. An orphaned lock (e.g., crashed request) blocks new token minting.

Report: Is a mint lock currently held for this purchaseId? When does/did it expire?

## Step 5: Diagnosis and Recovery Path

| Symptom | Root Cause | Recovery |
|---------|-----------|---------|
| JWT expired, Stripe shows credits remaining | Cookie expired (90-day TTL) | Call `recoverCreditsByEmail()` via `/api/credits/recover` |
| JWT creditsUsed > Stripe credits_used | JWT stale/corrupted | Re-mint token from Stripe via `/api/credits/recover` |
| JWT creditsUsed < Stripe credits_used | Cookie not updated after consumption | Re-mint via `/api/credits/recover` |
| JTI in consumed store, JWT unchanged | Race condition — old token in browser | Clear cookie, re-mint from Stripe |
| Mint lock orphaned | Crashed request during minting | Wait for lock TTL, or manually delete KV key |
| No JWT cookie at all | Payment succeeded but webhook failed | Use `/api/credits/recover` with email |

Key files:
- `lib/stripe-credits.ts` — `recoverCreditsByEmail()`, `getStripeCreditsUsed()`
- `app/api/credits/recover/route.ts` — recovery endpoint
- `app/api/credits/balance/route.ts` — balance check endpoint
