/**
 * Sanity tests for the deterministic quick-check scorer.
 * Run via: pnpm test
 */
import { quickCheckScore } from "../lib/quick-check/score"

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error(`✗ ${msg}`)
    process.exit(1)
  }
  console.log(`✓ ${msg}`)
}

// --- A strong resume should score well -----------------------------------
const goodResume = `
Jane Doe · jane@example.com · +351 912 345 678 · Lisbon, Portugal

Professional Summary
Senior product manager with 8 years building and scaling B2B SaaS products
for European and global markets. Proven track record of leading cross-functional
teams, shipping data-driven features, and growing revenue across multiple product lines.

Experience
Senior Product Manager — Acme Corp (2020–present)
- Led a team of 6 engineers to launch the analytics dashboard, increasing user retention by 32%.
- Reduced customer onboarding time by 40% by automating the signup flow and email sequences.
- Grew monthly recurring revenue from €50k to €180k in 18 months through pricing and packaging work.
- Presented quarterly roadmap reviews to the executive team and 3 enterprise customers.

Product Manager — Beta Inc (2017–2020)
- Shipped 12 features that drove a 25% increase in trial-to-paid conversion.
- Managed a €2M annual budget across 3 product lines and 2 regional markets.
- Analyzed funnel data to identify and fix a checkout drop-off, improving conversion by 18%.
- Mentored 2 junior product managers and coordinated a team of 4 designers.

Education
BSc Computer Science — University of Lisbon (2013–2017)
Graduated with distinction. Vice-president of the entrepreneurship club.

Skills
Product Strategy · Roadmapping · SQL · A/B Testing · User Research · Analytics
`

const good = quickCheckScore({ resumeText: goodResume })
assert(good.wordCount > 100, `good resume has 100+ words (got ${good.wordCount})`)
assert(good.score >= 70, `strong resume scores 70+ (got ${good.score})`)
assert(good.score <= 100, `score capped at 100 (got ${good.score})`)
const goodFindings = good.findings
assert(
  goodFindings.every((f) => f.score >= 0 && f.score <= 100),
  "all sub-scores within 0–100",
)
assert(good.findings.length >= 5, "at least 5 finding dimensions")
assert(good.topWeaknesses.length <= 3, "at most 3 top weaknesses")

// --- A weak resume should score poorly -----------------------------------
const weakResume = "My name is Bob. I like football and pizza. Call me maybe."
const weak = quickCheckScore({ resumeText: weakResume })
assert(weak.score < 55, `weak resume scores <55 (got ${weak.score})`)
assert(weak.topWeaknesses.length > 0, "weak resume has weaknesses")
// Contact check should catch the missing email/phone properly
const contactFinding = weak.findings.find((f) => f.id === "contact")
assert(!!contactFinding, "contact dimension present")
assert((contactFinding?.score ?? 100) < 100, "weak resume missing proper contact → contact score < 100")

// --- JD match only counted when JD provided ------------------------------
const noJd = quickCheckScore({ resumeText: goodResume })
assert(noJd.jdMatch === undefined, "no jdMatch when no JD provided")
assert(!noJd.findings.some((f) => f.id === "jd_match"), "jd_match not in findings when no JD")

const withJd = quickCheckScore({
  resumeText: goodResume,
  jobDescription: "We need a Senior Product Manager with SQL, A/B Testing, and Roadmapping experience. Must understand SaaS metrics.",
})
assert(!!withJd.jdMatch, "jdMatch present when JD provided")
assert((withJd.jdMatch?.total ?? 0) > 0, "JD keywords extracted")
assert((withJd.jdMatch?.matched ?? 0) > 0, "some JD keywords matched the resume")
assert(withJd.findings.some((f) => f.id === "jd_match"), "jd_match in findings when JD provided")

// --- Score bounds for empty-ish input ------------------------------------
const tiny = quickCheckScore({ resumeText: "x".repeat(120) })
assert(tiny.score >= 0 && tiny.score <= 100, "tiny resume still bounded 0–100")

console.log(`\n✓ All quick-check scorer tests passed (good=${good.score}, weak=${weak.score})`)
