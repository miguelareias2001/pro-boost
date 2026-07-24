import { describe, it } from "node:test"
import assert from "node:assert/strict"

import { runResumeImprovementWorkflow } from "../lib/workflow/resume-workflow"
import { normalizeImprovedContent, type ImprovedContent } from "../lib/workflow/content-improver"
import { generateResumeHtml } from "../lib/workflow/resume-generation"
import type { EvaluationSummary } from "../lib/evaluate/summary"
import type { EnhancedEvaluateResumeResponse, FormData } from "../lib/types"

const formData: FormData = {
  fullName: "Jordan Doe",
  email: "jordan@example.com",
  phone: "+1 555 0100",
  address: "Lisboa",
  website: "https://example.com",
  linkedin: "https://linkedin.com/in/jordandoe",
  jobTitle: "Engineer",
  company: "Acme",
  department: "Eng",
  professionalSummary: "Engineer",
  experience: [],
  education: [],
  skills: ["TypeScript"],
}

const evaluationContext: EvaluationSummary = {
  overallScore: 70,
  readinessLevel: "good",
  atsScore: 65,
  topWeaknesses: [],
  topStrengths: [],
  weakCriteria: [],
  strongCriteria: [],
  missingKeywords: [],
  redFlags: [],
  atsTips: [],
  improvementRoadmap: [],
  improvements: [],
  quickWins: [],
  sourceResumeText: "Original resume text with enough length to matter",
  jobDescription: "We are looking for an engineer",
  detectedLanguage: "en",
}

function stubEvaluation(): EnhancedEvaluateResumeResponse {
  return {
    overallScore: 80,
    criteria: [],
    readinessLevel: "good",
    atsScore: 70,
    keywordMatch: { matched: [], missing: [] },
    improvementRoadmap: [],
    competitiveAdvantage: [],
    redFlags: [],
    strengths: [],
    improvements: [],
    quickWins: [],
    atsTips: [],
    summary: "ok",
  }
}

const XSS = '<script>alert(1)</script>'
const XSS_ATTR = '"><img src=x onerror=alert(1)>'

// Content as a hostile direct-API caller could post it — every field carries a payload.
const HOSTILE_CONTENT: ImprovedContent = {
  professionalSummary: `Summary ${XSS}`,
  experience: [
    { role: `Dev ${XSS_ATTR}`, company: `Acme ${XSS}`, dates: "2020", bullets: [`Did things ${XSS}`] },
  ],
  education: [{ degree: `BSc ${XSS}`, school: `IST ${XSS_ATTR}`, year: "2020" }],
  skills: [`TypeScript ${XSS}`],
  certifications: [{ name: `Cert ${XSS}`, issuer: `Issuer ${XSS_ATTR}`, year: "2023" }],
  languages: [{ language: `English ${XSS}`, proficiency: `C2 ${XSS_ATTR}` }],
  projects: [{ name: `Proj ${XSS}`, description: `Desc ${XSS_ATTR}`, bullets: [`Bullet ${XSS}`] }],
}

function assertNoLiveMarkup(html: string) {
  assert.ok(!html.includes("<script"), "script tag survived")
  assert.ok(!/<img\b/i.test(html), "img tag survived")
  // Escaped "onerror=" as visible text is harmless; only an attribute inside a real tag is live.
  assert.ok(!/<[^>]*\bonerror\s*=/i.test(html), "onerror attribute survived inside a tag")
  assert.ok(html.includes("&lt;script&gt;"), "payload was not escaped into text")
}

describe("direct-API improvedContent path (escaping is provenance-independent)", () => {
  it("escapes hostile client-supplied content through the full workflow render", async () => {
    // No improveContent dependency needed: providedContent skips the improve step —
    // this is exactly the /api/generate-document direct path after normalization.
    const result = await runResumeImprovementWorkflow({
      formData,
      evaluationContext,
      improvedContent: normalizeImprovedContent(HOSTILE_CONTENT, formData),
      dependencies: {
        evaluate: async () => stubEvaluation(),
      },
    })
    assertNoLiveMarkup(result.content)
  })

  it("escapes hostile content in every section at the render entry", async () => {
    const html = await generateResumeHtml({
      formData,
      evaluationContext,
      iteration: 0,
      maxIterations: 1,
      improvedContent: HOSTILE_CONTENT,
    })
    assertNoLiveMarkup(html)
  })

  it("normalizes a malformed shape into safe defaults instead of throwing", () => {
    const malformed = {
      professionalSummary: 42,
      experience: { not: "an array" },
      education: [{ degree: 1, school: null, year: [] }],
      skills: "TypeScript",
      certifications: [{ name: 7 }],
      languages: "none",
      projects: [null],
    }
    const normalized = normalizeImprovedContent(malformed, formData)
    assert.strictEqual(normalized.professionalSummary, formData.professionalSummary)
    assert.deepStrictEqual(normalized.experience, [])
    assert.deepStrictEqual(normalized.skills, formData.skills)
    assert.ok(Array.isArray(normalized.certifications))
    assert.ok(Array.isArray(normalized.languages))
    assert.ok(Array.isArray(normalized.projects))
  })
})

describe("factual sections flow from /form to the renderer", () => {
  const improved: ImprovedContent = {
    professionalSummary: "Improved summary",
    experience: [],
    education: [],
    skills: ["TypeScript"],
    certifications: [{ name: "Improver Cert" }],
    languages: [{ language: "German", proficiency: "A1" }],
    projects: [{ name: "Dashboard", description: "Improver text", bullets: ["Improved bullet"] }],
  }

  // Runtime formData carries the ExtractedResumeData shape — the mismatch the override
  // reads through (TODO(shape-unification) in resume-generation.ts).
  const formWithFactual = {
    ...formData,
    certifications: [{ name: "User Cert", issuer: "User Issuer", year: "2024" }],
    languages: [{ language: "Portuguese", proficiency: "Native" }],
    projects: [{ name: "Dashboard", description: "User description" }],
  } as unknown as FormData

  it("user-edited certifications, languages and project text win over the improver's", async () => {
    const html = await generateResumeHtml({
      formData: formWithFactual,
      evaluationContext,
      iteration: 0,
      maxIterations: 1,
      improvedContent: improved,
    })
    assert.ok(html.includes("User Cert"))
    assert.ok(!html.includes("Improver Cert"))
    assert.ok(html.includes("Portuguese"))
    assert.ok(!html.includes("German"))
    assert.ok(html.includes("User description"))
    assert.ok(!html.includes("Improver text"))
    // Prose stays with the improver: matching project keeps its improved bullets.
    assert.ok(html.includes("Improved bullet"))
  })

  it("an emptied section stays out of the output", async () => {
    const html = await generateResumeHtml({
      formData: { ...formWithFactual, certifications: [], languages: [], projects: [] } as unknown as FormData,
      evaluationContext,
      iteration: 0,
      maxIterations: 1,
      improvedContent: improved,
    })
    assert.ok(!html.includes("Improver Cert"))
    assert.ok(!html.includes("German"))
    assert.ok(!html.includes("Dashboard"))
  })

  it("keeps the improver's sections when the form has no opinion (legacy payloads)", async () => {
    const html = await generateResumeHtml({
      formData,
      evaluationContext,
      iteration: 0,
      maxIterations: 1,
      improvedContent: improved,
    })
    assert.ok(html.includes("Improver Cert"))
    assert.ok(html.includes("German"))
  })

  it("escapes hostile user-typed factual fields (the /form is also untrusted input)", async () => {
    const hostileForm = {
      ...formData,
      certifications: [{ name: `Cert ${XSS}`, issuer: XSS_ATTR }],
      languages: [{ language: `PT ${XSS}` }],
      projects: [{ name: `P ${XSS}`, description: XSS_ATTR }],
    } as unknown as FormData
    const html = await generateResumeHtml({
      formData: hostileForm,
      evaluationContext,
      iteration: 0,
      maxIterations: 1,
      improvedContent: improved,
    })
    assertNoLiveMarkup(html)
  })
})
