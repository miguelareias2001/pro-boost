---
name: test-evaluation-workflow
description: E2E test the credit-based resume evaluation → generation workflow using Chrome browser automation
disable-model-invocation: true
---

# Resume Evaluation → Generation E2E Test

You are testing the complete credit-based resume evaluation to generation workflow for Pro Boost.
Use Chrome DevTools browser automation to execute this test.

## Test Workflow

### Step 1: Start Development Server

Start the Next.js dev server in the background:

```bash
cd /Users/miguelareias/Desktop/Projetos/personal-branding-package/pro-boost
npm run dev
```

Wait for the server to be ready (look for "Ready" message). Capture the PORT number (usually 3000).

Report: `✓ Started dev server on port {PORT}`

---

### Step 2: Navigate to Homepage

Navigate to `http://localhost:{PORT}` using chrome-devtools.

Report: `✓ Navigated to localhost:{PORT}`

---

### Step 3: Select Trial Credit Pack (€2.00)

On the homepage, find the "Trial" credit pack card (€2.00, 1 credit) and click its buy button.

Report: `✓ Selected Trial credit pack (1 credit, €2.00)`

---

### Step 4: Complete Checkout

On the checkout page, fill in:
- Name: "Test User"
- Email: "test@example.com"

Fill the Stripe card element with test card details:
- **Card Number:** 4242 4242 4242 4242
- **Expiry:** 04/36
- **CVC:** 234

Click the "Pay €2.00" or "Buy Credits" button.

Wait for payment confirmation and credit token creation.

Report: `✓ Payment completed (Trial pack, €2.00)`

---

### Step 5: Navigate to Evaluate Page

Navigate to `/evaluate` or click the evaluation CTA button.

Report: `✓ Navigated to /evaluate`

---

### Step 6: Fill Evaluation Form

Paste the sample resume into the textarea:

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

Report: `✓ Filled evaluation form`

---

### Step 7: Submit Evaluation

Select a resume style (e.g., "modern") and click the "Evaluate with AI" button.

Wait for evaluation (30-150 seconds). Look for:
- Overall score display (0-100)
- 10 criteria score breakdown
- Readiness level badge
- "Generate Improved Resume" button

Report: `✓ Evaluation complete (score: XX/100)`

---

### Step 8: Generate Improved Resume

Click the "Generate Improved Resume" button.

Wait for AI generation (3-30 seconds). Look for:
- Generated resume preview
- Download button

Report: `✓ Resume generated`

---

### Step 9: Download PDF

Click the "Download" button. Verify the PDF download is triggered.

Report: `✓ Downloaded improved-resume.pdf`

---

### Step 10: Test Complete

Report the final test summary:

```
✓ Started dev server on port {PORT}
✓ Navigated to localhost
✓ Selected Trial credit pack (1 credit, €2.00)
✓ Payment completed (Trial pack, €2.00)
✓ Navigated to /evaluate
✓ Filled evaluation form
✓ Evaluation complete (score: XX/100)
✓ Resume generated
✓ Downloaded improved-resume.pdf

TEST PASSED ✓
Credits used: 1 of 1 (Trial pack)
```

---

## Troubleshooting

### Server won't start
- Check if port 3000 is already in use
- Try killing existing Node processes
- Use a different port if needed

### Can't find elements
- Take a snapshot to see current page state
- Wait for loading states to complete

### Payment fails
- Verify test card: 4242 4242 4242 4242, 04/36, CVC 234
- Ensure Stripe test mode is enabled
- Check console for error messages

### Evaluation stuck
- AI evaluation can take 30-150 seconds
- Check browser console for errors
- Verify `TOGETHER_API_KEY` is set in `.env.local`

### Generation stuck
- AI generation can take 3-30 seconds
- Check console for errors
- Verify Together AI API access

---

## Chrome DevTools Tool Reference

| Tool | Purpose |
|------|---------|
| `chrome-devtools_navigate_page` | Navigate to URLs |
| `chrome-devtools_take_snapshot` | Read page accessibility tree |
| `chrome-devtools_click` | Click elements |
| `chrome-devtools_fill` | Fill input fields |
| `chrome-devtools_take_screenshot` | Capture visual state |
| `chrome-devtools_evaluate_script` | Run JavaScript |
| `chrome-devtools_list_console_messages` | Check for errors |
