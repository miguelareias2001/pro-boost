import assert from "node:assert"
import { describe, it } from "node:test"
import { generateResumeHtml } from "../lib/workflow/resume-generation"
import type { ImprovedContent } from "../lib/workflow/content-improver"
import type { FormData } from "../lib/types"

const baseForm: FormData = {
  fullName: "Jordan Doe",
  email: "jordan@example.com",
  phone: "+351 900 000 000",
  address: "Lisboa",
  website: "",
  linkedin: "",
  jobTitle: "Engineer",
  company: "Acme",
  department: "Eng",
  professionalSummary: "Engineer",
  experience: [],
  education: [],
  skills: ["TypeScript"],
}

// Marker in EVERY field the improver could conceivably leak one into — the factual
// placeholders ("[add dates]", "[add institution]", "[add year]") are exactly what
// escaped to production PDFs before the render-entry strip existed.
const MARKED_CONTENT: ImprovedContent = {
  professionalSummary: "Engineer improving delivery by [add metric] through automation.",
  experience: [
    {
      role: "Engineer [add role]",
      company: "Acme",
      dates: "[add dates]",
      bullets: [
        "Mentored two juniors, reducing issue resolution time by [add metric] through structured code review",
        "Delivered services across .NET/C# and C++ stacks by [add metric]",
      ],
    },
  ],
  education: [{ degree: "BSc Software Engineering", school: "[add institution]", year: "[add year]" }],
  skills: ["TypeScript", "[add skill]"],
  certifications: [{ name: "AWS SAA", issuer: "[add issuer]", year: "[add year]" }],
  languages: [{ language: "English", proficiency: "[add level]" }],
  projects: [{ name: "Dashboard", description: "Serves users daily by [adicionar métrica]", bullets: ["Cut load time by [add metric]"] }],
}

const renderInput = (formData: FormData, improvedContent?: ImprovedContent) => ({
  formData,
  iteration: 0,
  maxIterations: 1,
  language: "en",
  improvedContent,
})

describe("render invariant: no literal [...] marker ever reaches the document", () => {
  it("output contains no bracketed segment and no broken fragments", async () => {
    const html = await generateResumeHtml(renderInput(baseForm, MARKED_CONTENT))

    assert.ok(!/\[[^\]]*\]/.test(html), `bracketed marker survived: ${html.match(/\[[^\]]*\]/)?.[0]}`)
    assert.ok(!/\(\s*\)/.test(html), "empty parentheses survived")
    assert.ok(!html.includes("by through"), "dangling connector survived")
    assert.ok(/across \.NET\/C#/.test(html), ".NET lost its leading space")
    // Blank factual fields are omitted gracefully, not printed as placeholders.
    assert.ok(!html.toLowerCase().includes("add dates"))
    assert.ok(!html.toLowerCase().includes("add institution"))
  })

  it("holds on the unimproved formData fallback path too", async () => {
    const form = {
      ...baseForm,
      professionalSummary: "Engineer with a track record of [add metric] deliveries",
      experience: [{ position: "Dev", company: "Acme", duration: "[add dates]", description: "Shipped things" }],
    } as unknown as FormData
    const html = await generateResumeHtml(renderInput(form))
    assert.ok(!/\[[^\]]*\]/.test(html))
  })
})

describe("factual dates and education pass through from /form", () => {
  const formWithFacts = {
    ...baseForm,
    experience: [{ role: "Engineer", company: "Acme", startDate: "Jan 2020", endDate: "Dec 2022" }],
    education: [{ degree: "BSc Software Engineering", school: "IST", startDate: "2015", endDate: "2018" }],
  } as unknown as FormData

  it("user-reviewed dates and institution/year replace the improver's placeholders", async () => {
    const html = await generateResumeHtml(renderInput(formWithFacts, MARKED_CONTENT))
    assert.ok(html.includes("Jan 2020 – Dec 2022"))
    assert.ok(html.includes("IST"))
    assert.ok(html.includes("2015 – 2018"))
    assert.ok(!/\[[^\]]*\]/.test(html))
  })

  it("blank dates are omitted — no placeholder, no dangling punctuation", async () => {
    const form = {
      ...formWithFacts,
      experience: [{ role: "Engineer", company: "Acme", startDate: "", endDate: "" }],
      education: [{ degree: "BSc", school: "IST", startDate: "", endDate: "" }],
    } as unknown as FormData
    const html = await generateResumeHtml(renderInput(form, MARKED_CONTENT))
    assert.ok(!/\[[^\]]*\]/.test(html))
    assert.ok(!/\(\s*\)/.test(html), "education rendered an empty (year) shell")
  })

  it("a single-sided date renders alone without a dangling dash", async () => {
    const form = {
      ...formWithFacts,
      experience: [{ role: "Engineer", company: "Acme", startDate: "Jan 2020", endDate: "" }],
    } as unknown as FormData
    const html = await generateResumeHtml(renderInput(form, MARKED_CONTENT))
    assert.ok(html.includes("Jan 2020"))
    assert.ok(!html.includes("Jan 2020 –"))
  })
})
