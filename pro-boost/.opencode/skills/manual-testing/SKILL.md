---
name: manual-testing
description: Comprehensive manual testing guide for Pro Boost AI Resume Optimizer. Covers the complete end-to-end consumer workflow including credit purchase, resume evaluation, and improved resume generation. Includes step-by-step instructions, expected behaviors, edge cases, and troubleshooting.
license: MIT
compatibility: ">=1.0.0"
metadata:
  version: "1.0.0"
  author: "Project Team"
  tags: ["testing", "manual-testing", "e2e", "qa", "smoke-tests"]
---

# Manual Testing Guide — Pro Boost AI Resume Optimizer

This skill provides a comprehensive manual testing methodology for the Pro Boost AI Resume Optimizer. It enables thorough validation of the complete consumer workflow without requiring automated test infrastructure.

## Project Context

**Pro Boost** is a credit-based SaaS that evaluates and improves resumes using Together AI (Qwen3.5-9B). The consumer journey has three phases: purchase credits → evaluate resume → generate improved resume.

**Credit Packs:**
| Pack | Credits | Price | Per-Credit |
|------|---------|-------|------------|
| Trial | 1 | €2.00 | €2.00 |
| Starter | 3 | €5.99 | €2.00 |
| Standard | 10 | €17.99 | €1.80 |
| Professional | 25 | €39.99 | €1.60 |

---

## Prerequisites

### Environment Setup

```bash
cd /Users/miguelareias/Desktop/Projetos/personal-branding-package/pro-boost
pnpm install
pnpm dev
```

The app runs on **http://localhost:3000** (or next available port if 3000 is occupied).

> **Note:** The `middleware.ts` file has been removed. CSRF validation is no longer handled at the middleware level — it is now handled directly in each API route via `lib/csrf-middleware.ts`. See the "CSRF Token Flow" troubleshooting entry below for details.

### Required Test Accounts

1. **Stripe Test Mode:** Use Stripe test card `4242 4242 4242 4242` (or `4000 0000 0000 0002` for 2-digit decline)
2. **Email:** Use any valid email format (e.g., `test@example.com`)
3. **Resume Content:** Prepare a sample resume in both text and PDF formats

### Environment Variables

Ensure these are set in `.env.local`:

```
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
TOGETHER_API_KEY=...
JWT_SECRET=your-32-char-secret
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Test Suite 1: Credit Purchase Flow

### Test 1.1: Pricing Page Display

**Steps:**
1. Navigate to `/pricing`

**Expected Results:**
- All 4 credit packs display in a card grid
- Each card shows: pack name, credit count, price in EUR, savings percentage (if applicable)
- "Standard" pack displays "Most Popular" badge
- Credit balance (if JWT cookie exists) shows in top-right corner
- "Already purchased? Recover your credits" collapsible section is present

**Pass Criteria:**
- [ ] All 4 packs render with correct pricing
- [ ] Prices match `lib/pricing.ts` configuration
- [ ] "Most Popular" badge on Standard pack

---

### Test 1.2: Credit Pack Selection → Checkout

**Steps:**
1. On `/pricing`, click any credit pack card (e.g., "Starter" with 3 credits for €5.99)

**Expected Results:**
- Navigates to `/checkout?pack=starter`
- Page loads with selected pack pre-selected
- Shows pack summary (credits, price)

**Pass Criteria:**
- [ ] URL contains correct `pack` query parameter
- [ ] Pack details match selection

---

### Test 1.3: Checkout Form Validation

**Steps:**
1. On `/checkout?pack=starter`, leave name and email empty
2. Click the "Pay €5.99" button

**Expected Results:**
- Validation errors appear: "Full name is required" and "Email is required"
- Stripe CardElement does not appear until valid name + email provided

**Pass Criteria:**
- [ ] Validation errors display for empty required fields
- [ ] CardElement hidden until name + email valid

---

### Test 1.4: Valid Checkout Form → Stripe

**Steps:**
1. Enter valid name (e.g., "Test User")
2. Enter valid email (e.g., `test@example.com`)

**Expected Results:**
- Stripe CardElement appears below the form
- "Pay €5.99" button becomes enabled

**Pass Criteria:**
- [ ] CardElement renders
- [ ] Pay button is enabled

---

### Test 1.5: Successful Payment

**Steps:**
1. Complete the checkout form with valid name + email
2. Enter Stripe test card `4242 4242 4242 4242` (any future expiry `12/34`, any CVC)
3. Click "Pay €5.99"

**Expected Results:**
- Loading state appears on button
- Stripe processes payment (simulated success)
- Success screen displays: green checkmark, "Payment Successful", credits activated message
- "Start Evaluating Resumes" button appears
- JWT cookie `__Host-credit-token` is set (check browser DevTools → Application → Cookies)

**Pass Criteria:**
- [ ] Payment processes without errors
- [ ] Success confirmation displays
- [ ] JWT cookie created with correct payload (credits: 3, email: test@example.com)
- [ ] "Start Evaluating Resumes" button navigates to `/evaluate`

---

### Test 1.6: Failed Payment (Declined Card)

**Steps:**
1. Go through checkout again with a new pack
2. Use Stripe decline test card: `4000 0000 0000 0002`
3. Submit payment

**Expected Results:**
- Stripe returns decline error
- Error message displayed to user: "Your card was declined."
- No JWT cookie created
- User can retry with different card

**Pass Criteria:**
- [ ] Decline error handled gracefully
- [ ] User-friendly error message displayed
- [ ] No credit cookie created

---

### Test 1.7: Credit Recovery

**Steps:**
1. On `/pricing`, click "Already purchased? Recover your credits"
2. Enter email used in a previous purchase
3. Click "Recover Credits"

**Expected Results:**
- System looks up Stripe PaymentIntents by email
- If found, credits are recovered and JWT cookie is re-set
- If not found, appropriate "No purchases found" message

**Pass Criteria:**
- [ ] Recovery flow accessible from pricing page
- [ ] Successful recovery sets JWT cookie
- [ ] Appropriate message when no purchases found

---

## Test Suite 2: Resume Evaluation Flow

### Test 2.1: Evaluate Page Access (No Credits)

**Steps:**
1. Clear all cookies (especially `__Host-credit-token`)
2. Navigate to `/evaluate`

**Expected Results:**
- "Credits Required" gate displays
- "Buy Credits" button links to `/pricing`
- "Recover Credits" option available

**Pass Criteria:**
- [ ] Gate prevents access without credits
- [ ] CTA to purchase credits present

---

### Test 2.2: Evaluate Page Access (With Credits)

**Steps:**
1. Ensure JWT cookie is set (complete a purchase or use recovery)
2. Navigate to `/evaluate`

**Expected Results:**
- Evaluation form displays
- Header shows current credit balance (e.g., "3 credits remaining")
- Resume input area is visible

**Pass Criteria:**
- [ ] Credit balance displays correctly
- [ ] Form is accessible

---

### Test 2.3: Resume Text Input → Submit

**Steps:**
1. On `/evaluate`, paste resume text (minimum 50 characters) into the textarea
2. (Optional) Fill in targeting fields: target role, seniority level, job description
3. Click "Evaluate Resume"

**Expected Results:**
- Button enters loading state: "Evaluating..." with spinner
- Credit balance decrements by 1 (visible in header)
- API call to `/api/evaluate-resume` fires
- Results section expands with:
  - Overall score (0-100) in large text
  - Radar chart showing 10 criteria scores
  - Tabs: Criteria, Roadmap, Keywords, Insights

**Pass Criteria:**
- [ ] Loading state displays during evaluation
- [ ] Credit decremented after successful evaluation
- [ ] Score displayed (0-100 range)
- [ ] Radar chart renders with 10 axes
- [ ] All result tabs are clickable and populated

---

### Test 2.4: Resume PDF Upload

**Steps:**
1. On `/evaluate`, click "Upload PDF" button
2. Select a valid `.pdf` file

**Expected Results:**
- File is accepted (only PDF allowed)
- Preview or filename displays in UI
- Resume text area may auto-populate or remain empty for text extraction
- Submit behaves same as text input

**Pass Criteria:**
- [ ] PDF files accepted
- [ ] Non-PDF files rejected
- [ ] Evaluation proceeds with PDF

---

### Test 2.5: Resume Evaluation → Generate CTA

**Steps:**
1. Complete a successful resume evaluation
2. In the results section, click "Generate Improved Resume"

**Expected Results:**
- Navigation to `/generate`
- Evaluation context and extracted form data passed via localStorage

**Pass Criteria:**
- [ ] CTA button present after evaluation
- [ ] Navigation to `/generate` works
- [ ] Data preserved in localStorage

---

### Test 2.6: AI Quota/Error Handling

**Steps:**
1. Trigger evaluation when Together AI quota is exceeded (simulate by using invalid API key in dev)
2. Or wait for actual quota error in production testing

**Expected Results:**
- Error displayed: "AI evaluation failed: [specific error]"
- "Try Again" button appears
- Credit was NOT consumed (check balance)
- User can retry after addressing issue

**Pass Criteria:**
- [ ] Error handled gracefully
- [ ] Credit not consumed on API failure
- [ ] Retry option available

---

## Test Suite 3: Resume Generation Flow

### Test 3.1: Generate Page Access (No Credits)

**Steps:**
1. Clear cookies
2. Navigate directly to `/generate`

**Expected Results:**
- Redirect to `/evaluate?reason=expired`
- Appropriate messaging about needing valid credits

**Pass Criteria:**
- [ ] Protected route redirects without auth
- [ ] User-friendly redirect reason displayed

---

### Test 3.2: Generate Page (With Valid Credits)

**Steps:**
1. Complete an evaluation (credit consumed)
2. Navigate to `/generate` with evaluation context in localStorage

**Expected Results:**
- Auto-generation starts immediately (progress bar visible)
- "Gemini AI Powered" label shown (note: uses Together AI internally)
- Steps progress: "Generating resume styles..."
- Files generated count increments

**Pass Criteria:**
- [ ] Auto-generation starts on page load
- [ ] Progress UI shows current step
- [ ] Generation completes successfully

---

### Test 3.3: Preview Generated Resume

**Steps:**
1. On `/generate`, after generation completes, click "Preview" on any generated file

**Expected Results:**
- New browser tab opens
- HTML resume renders with correct styling
- All sections visible: header, contact, summary, experience, education, skills

**Pass Criteria:**
- [ ] Preview opens in new tab
- [ ] HTML renders correctly
- [ ] All resume sections present

---

### Test 3.4: Download Individual PDF

**Steps:**
1. On `/generate`, click "Download" on any generated file

**Expected Results:**
- PDF downloads to browser's default download location
- Filename includes style name (e.g., `resume_modern.pdf`)
- PDF opens in PDF reader with correct content

**Pass Criteria:**
- [ ] PDF downloads
- [ ] File named correctly
- [ ] PDF content matches preview

---

### Test 3.5: Download All Files

**Steps:**
1. On `/generate`, click "Download All Files"

**Expected Results:**
- All generated files download sequentially (1-second delay between)
- Each file downloads correctly
- No errors during batch download

**Pass Criteria:**
- [ ] All files download
- [ ] Correct file naming
- [ ] No download errors

---

### Test 3.6: Style Selection (if applicable)

**Steps:**
1. Before generating, select multiple styles (e.g., "modern" and "classic")
2. Generate resumes

**Expected Results:**
- Multiple files generated (one per selected style)
- Preview/Download available for each

**Pass Criteria:**
- [ ] Style selection UI present
- [ ] Multiple styles generate correctly

---

## Test Suite 4: Alternative Entry Points

### Test 4.1: Manual Form Entry (/form)

**Steps:**
1. Navigate to `/form` (if accessible without evaluation)

**Expected Results:**
- Multi-section form displays:
  - Personal Information (name, email, phone, address, website, LinkedIn)
  - Professional Summary
  - Work Experience (dynamic add/remove)
  - Education (dynamic add/remove)
  - Skills (tag input)
- Form validates required fields:
  - Full name (2+ chars)
  - Email (valid format)
  - Professional summary (50+ chars)
  - At least 1 work experience
  - At least 3 skills

**Pass Criteria:**
- [ ] All form sections render
- [ ] Dynamic fields (add/remove) work
- [ ] Validation enforces requirements
- [ ] On submit, navigates to `/styles`

---

## Test Suite 5: Edge Cases & Error Handling

### Test 5.1: Concurrent Credit Usage (Race Condition)

**Steps:**
1. Open two browser tabs with same JWT cookie
2. In both tabs, start evaluations simultaneously

**Expected Results:**
- Only ONE credit consumed (not two)
- Second request receives error or succeeds with same credit count
- JTI replay prevention works

**Pass Criteria:**
- [ ] Race condition handled
- [ ] Credit not double-spent

---

### Test 5.2: Credit Balance Exact Zero

**Steps:**
1. Use exactly your last credit for an evaluation
2. After evaluation, attempt another evaluation

**Expected Results:**
- "Credits Required" gate appears
- Cannot proceed without purchasing more credits

**Pass Criteria:**
- [ ] Zero balance blocks further evaluations
- [ ] Clear messaging about need to purchase

---

### Test 5.3: Expired JWT Handling

**Steps:**
1. Set JWT cookie to an expired state (manually in DevTools or wait for 90-day expiry)
2. Attempt to use the app

**Expected Results:**
- API returns 401 or auth error
- Redirect to appropriate action (recovery or purchase)

**Pass Criteria:**
- [ ] Expired tokens handled gracefully
- [ ] Clear user messaging

---

### Test 5.4: CSRF Protection

**Steps:**
1. On any mutating API endpoint, try making a request without valid CSRF token
2. (Automated: use curl or Postman to POST without CSRF headers)

**Expected Results:**
- API returns 403 Forbidden
- Error message: "Missing or invalid CSRF token"

**Pass Criteria:**
- [ ] CSRF protection blocks invalid requests
- [ ] Error response is user-friendly

---

### Test 5.5: Rate Limiting

**Steps:**
1. Make rapid successive API requests (e.g., 20+ evaluations in short time)
2. Observe rate limit response

**Expected Results:**
- Rate limit error returned (429 or similar)
- Retry-After header present

**Pass Criteria:**
- [ ] Rate limiting activates under high load
- [ ] Graceful degradation

---

## Test Suite 6: Smoke Tests (Quick Validation)

For rapid validation after deployment:

### Smoke Test Sequence

1. **Purchase:** `/pricing` → buy 1 credit pack → payment succeeds
2. **Evaluate:** `/evaluate` → paste sample resume → evaluation returns score
3. **Generate:** `/generate` → generate completes → download PDF
4. **Cleanup:** Check credit balance decremented correctly

---

## Troubleshooting

### Middleware Edge Runtime Issue (EvalError)

**Symptom:** Blank page with error overlay showing `EvalError: Code generation from strings disallowed for this context`

**Cause:** Next.js 15 middleware runs in Edge Runtime, which blocks `eval()` and `new Function()` via Content Security Policy. Webpack uses `eval()` internally for module loading in the Edge Runtime bundle, triggering this error even if your code doesn't call `eval()` directly.

**Status — FIXED:** The `middleware.ts` file has been removed entirely. CSRF validation has been moved to individual API routes.

**How it works now:**
- A new file `lib/csrf-middleware.ts` contains a `validateCsrfRequest()` function that validates CSRF tokens using constant-time comparison (charCodeAt XOR).
- This function is called at the beginning of each POST handler in the following API routes:
  - `/api/create-payment-intent`
  - `/api/evaluate-resume`
  - `/api/generate-document`
  - `/api/credits/confirm`
  - `/api/credits/recover`
- If you see this error again, check whether a new `middleware.ts` was accidentally re-introduced.

---

### Stripe Elements Not Rendering

**Symptom:** CardElement doesn't appear after entering name/email

**Fix:**
1. Verify `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is set
2. Check browser console for Stripe initialization errors
3. Ensure page is served over HTTPS in production (required for Stripe)

---

### AI Evaluation Returns Empty Scores

**Symptom:** Evaluation succeeds but all scores are 0

**Fix:**
1. Verify `TOGETHER_API_KEY` is valid
2. Check Together AI account has available credits/quota
3. Review server logs for AI API errors

---

### PDF Download Fails

**Symptom:** Download button doesn't trigger download

**Fix:**
1. Check browser console for jsPDF errors
2. Verify browser allows downloads from the site
3. Try different browser

---

### Dev Server Issues (Corrupted .next Directory)

**Symptom:** Dev server crashes, shows inexplicable build errors, or serves stale content after deleting `.next`

**Cause:** The `.next` directory can become corrupted if deleted while the dev server is still running.

**Fix:**
1. Stop the dev server (Ctrl+C)
2. Delete the `.next` directory: `rm -rf .next`
3. Restart the dev server: `pnpm dev`

Always stop the dev server before deleting `.next`.

---

### Stripe Test Card Cannot Be Filled via Chrome DevTools

**Symptom:** Chrome DevTools automation (fill/type) cannot enter test card number `4242 4242 4242 4242` into the Stripe CardElement

**Cause:** Stripe Elements render inside cross-origin iframes. Chrome DevTools automation tools cannot interact with cross-origin iframe content due to browser security restrictions.

**Workaround:** For manual testing of the payment flow, use one of these approaches:
- **Browser directly:** Manually type the test card number into the Stripe Elements iframe
- **Stripe CLI:** Use `stripe trigger payment_intent.succeeded` to simulate payments server-side
- **API directly:** Use curl or Postman to test the `/api/create-payment-intent` endpoint

---

### CSRF Token Flow (Double-Submit Cookie Pattern)

**How it works:**

1. **Token generation:** Client calls `GET /api/csrf-token` to receive a CSRF token
2. **Cookie set:** The token is set as an `__Host-csrf-token` cookie with these security attributes:
   - `HttpOnly` — not accessible via JavaScript
   - `Secure` — HTTPS only
   - `SameSite=Strict` — no cross-site requests
3. **Request validation:** For all mutating API requests (POST), the client must include the same token value in the `x-csrf-token` header
4. **Server check:** The server validates that the cookie token and header token match using constant-time comparison (charCodeAt XOR) to prevent timing attacks

**If CSRF validation fails:**
- API returns `403 Forbidden` with message `"Missing or invalid CSRF token"`
- Ensure the client fetches `/api/csrf-token` before making POST requests
- Check that the `x-csrf-token` header is included in the request
- Verify the `__Host-csrf-token` cookie is present in browser DevTools → Application → Cookies

**Note:** Since middleware was removed, CSRF validation is now handled inside each API route handler via `validateCsrfRequest()` from `lib/csrf-middleware.ts`, not at the middleware layer.

---

## Test Data Templates

### Sample Resume (Text Format)

```
John Doe
Senior Software Engineer
Email: john.doe@example.com | Phone: +1 555-123-4567 | LinkedIn: linkedin.com/in/johndoe

PROFESSIONAL SUMMARY
Results-driven software engineer with 8+ years of experience building scalable web applications. 
Proficient in TypeScript, React, Node.js, and cloud infrastructure. Led teams of 5-10 engineers 
and delivered products used by millions of users.

WORK EXPERIENCE
Senior Software Engineer | TechCorp Inc. | 2020 - Present
- Architected and built a real-time analytics dashboard processing 1M+ events/day
- Reduced API latency by 40% through caching strategies and database optimization
- Mentored 5 junior engineers and established code review best practices

Software Engineer | StartupXYZ | 2017 - 2020
- Built core product features using React and Node.js serving 100K+ users
- Implemented CI/CD pipelines reducing deployment time from 2 hours to 15 minutes
- Led migration from monolith to microservices architecture

EDUCATION
Bachelor of Science in Computer Science | State University | 2017

SKILLS
TypeScript, JavaScript, React, Node.js, PostgreSQL, MongoDB, AWS, Docker, Kubernetes, GraphQL
```

---

## Reporting Test Results

After completing manual testing, document:

1. **Test Date & Environment:** Date, browser, Node version, app version
2. **Pass/Fail Summary:** Count of tests passed vs failed
3. **Failed Tests:** Steps to reproduce, expected vs actual, screenshots
4. **Performance Notes:** Any slowness or unusual latency
5. **Security Concerns:** Any unexpected behavior with auth/payments

---

## Related Skills

- `frontend-design` — For UI/UX testing methodology
- `code-review` — For reviewing test implementation quality
