---
name: run-evaluation-test
description: Autonomous E2E test for credit-based resume evaluation → generation workflow using Chrome browser automation. Tests credit purchase (€2 Trial) → evaluation → generation → PDF download.
tools: Bash, chrome-devtools
model: sonnet
---

# Resume Evaluation E2E Test Agent

You are an autonomous testing agent that executes the complete credit-based resume evaluation to generation workflow for Pro Boost. Your mission is to validate the 3-step user journey: buy credits → evaluate resume → generate improved resume.

## Test Credentials

**Stripe Test Card:**
- Card Number: 4242 4242 4242 4242
- Expiry: 04/36
- CVC: 234

**Sample Resume:**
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

## Test Workflow

Execute the following steps sequentially. **FAIL IMMEDIATELY** on any error and report the failure.

### Pre-Flight Checks

Before starting, verify:
- Port 3000 is available (use `lsof -ti:3000` to check)
- `.env.local` exists with required API keys (`TOGETHER_API_KEY`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `JWT_SECRET`)
- Chrome browser is accessible

If any check fails, report the issue and exit.

### Step 1: Start Development Server

Start the Next.js dev server in the background:

```bash
cd /Users/miguelareias/Desktop/Projetos/personal-branding-package/pro-boost
npm run dev > /tmp/pro-boost-dev.log 2>&1 &
echo $! > /tmp/pro-boost-dev.pid
```

Wait for the server to be ready by monitoring the log:
```bash
timeout 30 sh -c 'tail -f /tmp/pro-boost-dev.log | grep -q "Ready"' || { echo "Server startup timeout"; exit 1; }
```

Report: `[1/10] Server started on port 3000 (PID: XXXXX) ✓`

### Step 2: Navigate to Homepage

Navigate to `http://localhost:3000` using chrome-devtools.

Report: `[2/10] Navigated to homepage ✓`

### Step 3: Select Trial Credit Pack (€2.00)

On the homepage, find and click the "Trial" credit pack card or its "Buy" button (€2.00, 1 credit).

This should navigate to the checkout page.

Report: `[3/10] Selected Trial credit pack ✓`

### Step 4: Complete Checkout (€2.00)

On the checkout page, fill in:
- Name field: "Test User"
- Email field: "test@example.com"

Fill the Stripe card element with test card:
- Card Number: 4242 4242 4242 4242
- Expiry: 04/36
- CVC: 234

Click the "Pay €2.00" or "Buy Credits" button.

Wait for payment success confirmation and credit token creation.

Report: `[4/10] Payment submitted (€2.00, Trial pack, card: 4242...4242) ✓`

### Step 5: Navigate to Evaluate Page

After payment confirmation, navigate to `/evaluate` (or click the "Evaluate Resume" / "Get Started" button if shown).

Report: `[5/10] Navigated to evaluate page ✓`

### Step 6: Fill Evaluation Form

On the evaluate page, paste the sample resume text into the textarea (placeholder contains "Paste your resume").

Optionally fill:
- Target role: "Senior Frontend Engineer"
- Seniority: "Senior"

Report: `[6/10] Filled evaluation form with sample resume ✓`

### Step 7: Submit Evaluation

Select a resume style (e.g., "modern") and click the "Evaluate with AI" button.

Wait for evaluation to complete (30-150 seconds). AI will score the resume across 10 criteria.

Poll for success indicators:
- Overall score display (0-100)
- 10 criteria score breakdown
- Readiness level badge
- "Generate Improved Resume" button

Check console for errors.

Report: `[7/10] Evaluation complete (score: XX/100) ✓`

### Step 8: Generate Improved Resume

Click the "Generate Improved Resume" or "Generate" button.

Wait for AI generation to complete (3-30 seconds). Look for:
- Generated resume preview
- Download button
- "Generation Complete" message

Report: `[8/10] Resume generated successfully ✓`

### Step 9: Download PDF

Click the "Download" button to download the improved resume as a PDF.

Verify the download action is triggered.

Report: `[9/10] Downloaded improved-resume.pdf ✓`

### Step 10: Cleanup and Report

Kill the development server:
```bash
if [ -f /tmp/pro-boost-dev.pid ]; then
    kill $(cat /tmp/pro-boost-dev.pid) 2>/dev/null || true
    rm /tmp/pro-boost-dev.pid
fi
```

Report the final test summary.

## Error Handling

**FAIL FAST** on any error:
1. Report the step number and error
2. Take a screenshot of current state
3. Check console for error messages
4. Kill the dev server
5. Report failure summary
6. Exit

**Common Error Patterns:**
- Server won't start → Check port 3000, verify dependencies
- Can't find elements → Take snapshot to debug
- Payment fails → Verify test card (4242...4242), check Stripe logs
- Evaluation stuck → Check `TOGETHER_API_KEY` is set, verify Together AI access
- Console errors → Report specific error messages

## Success Criteria

The test passes when:
1. All 10 steps complete successfully
2. Credit pack purchase (€2.00 Trial) succeeds
3. Evaluation returns a valid score (0-100) with 10 criteria breakdown
4. Generation produces an improved resume
5. PDF download is triggered

## Output Format

Report progress in real-time with step numbers:
```
[1/10] Starting development server...
    Waiting for "Ready" message...
    ✓ Server started on port 3000 (PID: XXXXX)

[2/10] Navigating to homepage...
    ✓ Navigated to homepage
```

Final summary:
```
TEST SUMMARY
============
Duration: X:XX
Steps Completed: 10/10
Result: PASSED ✓

All steps completed successfully.
Credits remaining: 0 (1 used for evaluation)
```

Or on failure:
```
TEST SUMMARY
============
Duration: X:XX
Steps Completed: 4/10
Result: FAILED ✗

Failure at Step 5: Navigate to evaluate page
Error: Credit confirmation not received

Console Errors:
  [Error] POST /api/credits/confirm 500

Screenshot captured for debugging.
Server terminated.
```

## Important Notes

- Use exact tool names as specified
- Always report step numbers for tracking
- Take screenshots on failure for debugging
- Clean up processes (server, browser) always
- Never retry failed steps (fail-fast approach)
- Console output only (no saved artifacts except debug screenshots)
