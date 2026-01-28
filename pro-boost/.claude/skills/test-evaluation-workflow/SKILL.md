---
name: test-evaluation-workflow
description: E2E test the resume evaluation → generation workflow using Claude in Chrome browser automation
disable-model-invocation: true
---

# Resume Evaluation → Generation E2E Test

You are testing the complete resume evaluation to document generation workflow for Pro Boost.
Use Claude in Chrome browser automation tools to execute this test.

## Test Workflow

### Step 1: Start Development Server

First, start the Next.js dev server in the background:

```bash
npm run dev
```

Wait for the server to be ready (look for "Ready" message or similar). Capture the PORT number (usually 3000, but may vary).

Report: `✓ Started dev server on port {PORT}`

---

### Step 2: Initialize Browser Context

Get or create a browser tab group:

```
mcp__claude-in-chrome__tabs_context_mcp with createIfEmpty: true
```

This returns available tabs. Save the tab ID for subsequent actions.

---

### Step 3: Navigate to Homepage

Navigate to `http://localhost:{PORT}` using `mcp__claude-in-chrome__navigate`.

Report: `✓ Navigated to localhost:{PORT}`

---

### Step 4: Click "Try Resume Evaluator"

Use `mcp__claude-in-chrome__find` with query: `"Try Resume Evaluator"` to locate the button.

Then use `mcp__claude-in-chrome__computer` with:
- action: `left_click`
- element: "Try Resume Evaluator button"
- ref: {ref_from_find}

Report: `✓ Clicked "Try Resume Evaluator"`

---

### Step 5: Fill Evaluation Form

You should now be on `/evaluate`. Fill the form with sample data:

**Option A: Paste Resume Text**
1. Find the textarea with placeholder containing "Paste your resume"
2. Type the following sample resume:

```
John Doe
Senior Software Engineer

Professional Summary:
Experienced software developer with 5+ years building web applications.

Experience:
Software Developer at TechCorp (2020-2023)
- Built React applications
- Worked with Node.js backend
- Implemented REST APIs

Junior Developer at StartupXYZ (2018-2020)
- Developed frontend features
- Collaborated with design team

Education:
BS Computer Science, State University (2017)

Skills:
JavaScript, React, Node.js, Python, TypeScript, SQL
```

**Option B: Upload PDF (Alternative)**
- Click the "Upload PDF" button
- For testing, use text paste instead (simpler)

**Optional Fields** (you may skip these):
- Target role: "Senior Frontend Engineer"
- Seniority: "Senior"
- Job description: leave empty for basic test

Report: `✓ Filled evaluation form`

---

### Step 6: Click "Evaluate with AI"

Find the button with text `"Evaluate with AI"` and click it.

This will open a payment dialog.

Report: `✓ Clicked "Evaluate with AI"`

---

### Step 7: Fill Payment (First Payment - €3.99)

The payment dialog should appear. Fill the Stripe CardElement with test card details:

**Card Number:** 4242 4242 4242 4242
**Expiry:** 04/36
**CVC:** 234

Note: The CardElement is an iframe. You may need to:
1. Take a screenshot to see the card input
2. Use `mcp__claude-in-chrome__computer` with `type` action
3. Type: `4242 4242 4242 4242 04/36 234` (with appropriate spaces)

Then click the "Pay €3.99" button.

Report: `✓ Filled payment (4242 4242 4242 4242 04/36 234)`

---

### Step 8: Wait for Evaluation Results

Wait for the evaluation to complete. This may take 30-60 seconds.

Look for:
- Score display (e.g., "XX/100")
- Readiness level badge
- Criteria scores
- The "Let AI Fix the Issues Found" section with a "Generate for €4.24" button

Report: `✓ Evaluation complete (score: XX/100)`

---

### Step 9: Click "Generate for €4.24"

Find the button inside the "Let AI Fix the Issues Found" div. Look for text containing:
- "Generate for €4.24"
- OR "Generate Optimized Resume"
- OR "Fix with AI"

Click this button to proceed to style selection.

Report: `✓ Clicked "Generate for €4.24"`

---

### Step 10: Select 3 Random Styles

You should now be on `/styles?types=resume&fromEvaluation=true`.

There are 6 style cards:
1. Modern
2. Classic
3. Creative
4. Minimal
5. Corporate
6. Vibrant

Click **exactly 3 different style cards**. You can choose randomly (e.g., Modern, Classic, Creative).

Look for the "Continue (3)" button to confirm 3 styles are selected.

Report: `✓ Selected 3 styles: [Style1, Style2, Style3]`

---

### Step 11: Click "Continue (3)"

Find and click the "Continue (3)" button to proceed to checkout.

Report: `✓ Continued to checkout`

---

### Step 12: Fill Payment (Second Payment - €4.24)

You should now be on `/checkout?...`.

Fill the Stripe CardElement again with the same test card:
**Card Number:** 4242 4242 4242 4242
**Expiry:** 04/36
**CVC:** 234

Then click the "Pay €4.24" button.

Report: `✓ Filled payment (4242 4242 4242 4242 04/36 234)`

---

### Step 13: Wait for Generation Success

After successful payment, you should see:
- "Payment successful!" message
- "Redirecting to document generation..." message
- Auto-redirect to `/generate` after 2 seconds

On the generate page, wait for AI generation to complete. Look for:
- "Generation Complete!" message
- Progress bar at 100%
- File cards showing generated resumes

This may take 2-3 minutes.

Report: `✓ Payment successful`
Report: `✓ Generated 3 resume files`

---

### Step 14: Preview One Resume

Find the first generated resume card (should be "Resume - Modern" or similar).

Click the "Preview" button on this card.

A new window/tab should open showing the HTML preview.

Report: `✓ Previewed resume-{style}.html`

---

### Step 15: Download One Resume

On the same resume card, click the "Download" button.

The file should download as `resume-{style}.pdf`.

Report: `✓ Downloaded resume-{style}.pdf`

---

### Step 16: Test Complete

Report the final test summary:

```
✓ Started dev server on port {PORT}
✓ Navigated to localhost
✓ Clicked "Try Resume Evaluator"
✓ Filled evaluation form
✓ Clicked "Evaluate with AI"
✓ Filled payment (4242 4242 4242 4242 04/36 234)
✓ Evaluation complete (score: XX/100)
✓ Clicked "Generate for €4.24"
✓ Selected 3 styles: [Style1, Style2, Style3]
✓ Continued to checkout
✓ Filled payment (4242 4242 4242 4242 04/36 234)
✓ Payment successful
✓ Generated 3 resume files
✓ Previewed resume-{style}.html
✓ Downloaded resume-{style}.pdf

TEST PASSED ✓
```

---

## Troubleshooting

### Server won't start
- Check if port 3000 is already in use
- Try killing existing Node processes
- Use a different port if needed

### Can't find elements
- Use `mcp__claude-in-chrome__read_page` to see current page state
- Take screenshots to verify what's visible
- Check for loading states (wait for page to fully load)

### Payment fails
- Verify test card: 4242 4242 4242 4242 04/36 234
- Ensure Stripe test mode is enabled
- Check for any error messages

### Generation stuck
- AI generation can take 2-3 minutes
- Check browser console for errors
- Verify GOOGLE_GENERATIVE_AI_API_KEY is set

---

## Claude in Chrome Tool Reference

| Tool | Purpose |
|------|---------|
| `tabs_context_mcp` | Get/create browser tab group |
| `navigate` | Navigate to URLs |
| `find` | Locate elements by text/description |
| `computer` | Click, type, wait, screenshot |
| `read_page` | Read page accessibility tree |
| `read_console_messages` | Check for errors |

---

## Key Files Reference

| File | Purpose |
|------|---------|
| `app/page.tsx:84` | "Try Resume Evaluator" button |
| `app/evaluate/page.tsx:248` | "Evaluate with AI" button |
| `app/evaluate/page.tsx:295` | "Generate for €X.XX" button |
| `app/styles/page.tsx:220` | "Continue (N)" button |
| `app/checkout/page.tsx:110` | "Pay" button |
| `app/generate/page.tsx:737` | "Preview" button |
| `app/generate/page.tsx:740` | "Download" button |
