import { describe, it } from "node:test"
import assert from "node:assert/strict"

import { runResumeImprovementWorkflow } from "../lib/workflow/resume-workflow"
import { validateImprovedContent, enforceSourceEvidence, trimVagueResultClause } from "../lib/workflow/content-improver"
import { metricMarkerFor } from "../lib/workflow/shared-templates"
import type { ImprovedContent } from "../lib/workflow/content-improver"
import type { EvaluationSummary } from "../lib/evaluate/summary"
import type { EnhancedEvaluateResumeResponse, FormData } from "../lib/types"

function makeEvaluation(score: number, summary: string): EnhancedEvaluateResumeResponse {
  return {
    overallScore: score,
    criteria: [],
    readinessLevel: score >= 85 ? "excellent" : score >= 70 ? "good" : "needs-work",
    atsScore: score,
    keywordMatch: { matched: [], missing: [] },
    improvementRoadmap: [],
    competitiveAdvantage: [],
    redFlags: [],
    strengths: [],
    improvements: [],
    quickWins: [],
    atsTips: [],
    summary,
  }
}

const formData: FormData = {
  fullName: "Jordan Doe",
  email: "jordan@example.com",
  phone: "+1 555 0100",
  address: "Remote",
  website: "https://example.com",
  linkedin: "https://linkedin.com/in/jordandoe",
  jobTitle: "Product Designer",
  company: "Acme",
  department: "Design",
  professionalSummary: "Design leader",
  experience: [],
  education: [],
  skills: ["Figma"],
}

const evaluationContext: EvaluationSummary = {
  overallScore: 72,
  readinessLevel: "good",
  atsScore: 65,
  topWeaknesses: ["Quantification & Metrics"],
  topStrengths: ["Formatting & Readability"],
  weakCriteria: [],
  strongCriteria: [],
  missingKeywords: ["leadership"],
  redFlags: [],
  atsTips: [],
  improvementRoadmap: [],
  improvements: [],
  quickWins: [],
  sourceResumeText: "Original resume text with weak bullets",
}

const LONG_HTML = `<html><body><p>${"Improved resume content. ".repeat(20)}</p></body></html>`

describe("resume generation workflow", () => {
  it("runs improve → render → rescore exactly once each", async () => {
    const calls: string[] = []

    const result = await runResumeImprovementWorkflow({
      formData,
      evaluationContext,
      dependencies: {
        improveContent: async () => {
          calls.push("improve")
          return { professionalSummary: "s", experience: [], education: [], skills: [] }
        },
        generate: async () => {
          calls.push("generate")
          return LONG_HTML
        },
        evaluate: async () => {
          calls.push("evaluate")
          return makeEvaluation(86, "score-86")
        },
      },
    })

    // The whole point of the refactor: no loop, so no repeated calls.
    assert.deepStrictEqual(calls, ["improve", "generate", "evaluate"])
    assert.strictEqual(result.finalEvaluation.overallScore, 86)
    assert.strictEqual(result.reachedTarget, true)
    assert.strictEqual(result.content, LONG_HTML)
  })

  it("reports before and after as two attempts for the score card", async () => {
    const result = await runResumeImprovementWorkflow({
      formData,
      evaluationContext,
      dependencies: {
        improveContent: async () => undefined,
        generate: async () => LONG_HTML,
        evaluate: async () => makeEvaluation(80, "score-80"),
      },
    })

    assert.strictEqual(result.attempts.length, 2)
    assert.strictEqual(result.attempts[0].score, 72)
    assert.strictEqual(result.attempts[1].score, 80)
  })

  it("still returns the resume when the rescore fails", async () => {
    const result = await runResumeImprovementWorkflow({
      formData,
      evaluationContext,
      dependencies: {
        improveContent: async () => undefined,
        generate: async () => LONG_HTML,
        evaluate: async () => { throw new Error("provider 502") },
      },
    })

    // A scoring failure must never cost the user the resume they paid for.
    assert.strictEqual(result.content, LONG_HTML)
    assert.strictEqual(result.finalEvaluation.overallScore, 72)
    assert.strictEqual(result.reachedTarget, false)
  })

  it("still returns the resume when content improvement fails", async () => {
    let generated = false

    const result = await runResumeImprovementWorkflow({
      formData,
      evaluationContext,
      dependencies: {
        improveContent: async () => { throw new Error("model unavailable") },
        generate: async () => { generated = true; return LONG_HTML },
        evaluate: async () => makeEvaluation(70, "score-70"),
      },
    })

    assert.strictEqual(generated, true)
    assert.strictEqual(result.content, LONG_HTML)
  })

  // A drop cannot be reverted (there is one candidate, not a series), so it must be REPORTED —
  // the before/after card reads this flag to drop the green and the improvement claim.
  it("reports a rescore that came in below the original", async () => {
    const result = await runResumeImprovementWorkflow({
      formData,
      evaluationContext,
      dependencies: {
        improveContent: async () => undefined,
        generate: async () => LONG_HTML,
        evaluate: async () => makeEvaluation(44, "score-44"),
      },
    })

    assert.strictEqual(result.scoreRegressed, true)
    assert.strictEqual(result.reachedTarget, false)
    assert.strictEqual(result.attempts[1].score, 44)
  })

  it("does not flag a regression when the score improved or the rescore never ran", async () => {
    const improved = await runResumeImprovementWorkflow({
      formData,
      evaluationContext,
      dependencies: {
        improveContent: async () => undefined,
        generate: async () => LONG_HTML,
        evaluate: async () => makeEvaluation(80, "score-80"),
      },
    })
    assert.strictEqual(improved.scoreRegressed, false)

    const unscored = await runResumeImprovementWorkflow({
      formData,
      evaluationContext,
      dependencies: {
        improveContent: async () => undefined,
        generate: async () => LONG_HTML,
        evaluate: async () => { throw new Error("provider 502") },
      },
    })
    assert.strictEqual(unscored.scoreRegressed, false)
  })

  it("requires source resume text", async () => {
    await assert.rejects(
      runResumeImprovementWorkflow({
        formData,
        evaluationContext: { ...evaluationContext, sourceResumeText: "" },
      }),
      /Original resume text is required/,
    )
  })
})

describe("fabrication guard", () => {
  const source = "Acme — led the migration project. Team of 4 engineers. Reduced build time by 30%."

  function content(overrides: Partial<ImprovedContent>): ImprovedContent {
    return { professionalSummary: "", experience: [], education: [], skills: [], ...overrides }
  }

  it("accepts claims that appear in the source", () => {
    const result = validateImprovedContent(
      content({ professionalSummary: "Engineer who cut build time by 30%." }),
      formData,
      source,
    )
    assert.strictEqual(result.ok, true)
  })

  it("flags an invented percentage in the summary", () => {
    const result = validateImprovedContent(
      content({ professionalSummary: "Engineer who cut build time by 85%." }),
      formData,
      source,
    )
    assert.strictEqual(result.ok, false)
    assert.match(result.warnings[0], /85%/)
  })

  it("flags an invented metric inside an experience bullet", () => {
    const result = validateImprovedContent(
      content({
        experience: [{ role: "Dev", company: "Acme", dates: "2020", bullets: ["Grew revenue to $2 million"] }],
      }),
      formData,
      source,
    )
    assert.strictEqual(result.ok, false)
    assert.match(result.warnings.join(" "), /\$2 million/)
  })

  it("does not flag the missing-metric marker", () => {
    const marker = metricMarkerFor("en")
    const result = validateImprovedContent(
      content({ experience: [{ role: "Dev", company: "Acme", dates: "2020", bullets: [`Cut build time by ${marker}`] }] }),
      formData,
      source,
    )
    assert.strictEqual(result.ok, true)
  })

  it("does not mistake a year for a supporting figure", () => {
    // "20" occurs inside "2020" in the source; a naive substring check would pass this.
    const result = validateImprovedContent(
      content({ professionalSummary: "Managed 20 people." }),
      formData,
      "Joined in 2020 as an engineer.",
    )
    assert.strictEqual(result.ok, false)
  })

  it("flags a company that is in neither the source nor the form data", () => {
    const result = validateImprovedContent(
      content({ experience: [{ role: "Dev", company: "Globex", dates: "2020", bullets: [] }] }),
      formData,
      source,
    )
    assert.strictEqual(result.ok, false)
    assert.match(result.warnings.join(" "), /Globex/)
  })

  it("accepts a company the user typed in the form but never wrote in the resume", () => {
    const withExperience: FormData = {
      ...formData,
      experience: [{ company: "Globex", position: "Dev", duration: "2020", description: "" }],
    }
    const result = validateImprovedContent(
      content({ experience: [{ role: "Dev", company: "Globex", dates: "2020", bullets: [] }] }),
      withExperience,
      source,
    )
    assert.strictEqual(result.ok, true)
  })

})

describe("source-evidence guard: skills, JD keywords, proficiency levels", () => {
  const source =
    "Senior developer at Acme. Skills: JavaScript, React, Node.js, technical leadership. English (fluent)."

  function content(overrides: Partial<ImprovedContent>): ImprovedContent {
    return { professionalSummary: "", experience: [], education: [], skills: [], ...overrides }
  }

  it("accepts skills evidenced in the source, whole-phrase or reworded", () => {
    const form: FormData = { ...formData, skills: ["JavaScript", "React", "Technical Leadership"] }
    const result = validateImprovedContent(
      content({ skills: ["JavaScript", "React", "Technical Leadership"] }),
      form,
      source,
    )
    assert.strictEqual(result.ok, true)
  })

  it("flags source skills the output dropped — coverage is total, not a selection", () => {
    const form: FormData = { ...formData, skills: ["JavaScript", "React", "Docker", "Technical Leadership"] }
    const result = validateImprovedContent(content({ skills: ["JavaScript", "React"] }), form, source)
    assert.strictEqual(result.ok, false)
    assert.match(result.warnings.join(" "), /Docker.*dropped/)
    assert.match(result.warnings.join(" "), /Technical Leadership.*dropped/)
  })

  it("accepts regrouped skills as coverage — tokens may move between entries", () => {
    const form: FormData = { ...formData, skills: ["Agile, Scrum & Kanban", "Git & CI/CD Pipelines"] }
    const result = validateImprovedContent(
      content({ skills: ["Agile", "Scrum & Kanban", "Git & CI/CD Pipelines"] }),
      form,
      source,
    )
    assert.strictEqual(result.ok, true)
  })

  it("flags an injected technology and a JavaScript→TypeScript swap", () => {
    const result = validateImprovedContent(
      content({ skills: ["TypeScript", "Kubernetes"] }),
      formData,
      source,
    )
    assert.strictEqual(result.ok, false)
    assert.match(result.warnings.join(" "), /TypeScript/)
    assert.match(result.warnings.join(" "), /Kubernetes/)
  })

  it("flags a proficiency level attached to a real skill", () => {
    const result = validateImprovedContent(content({ skills: ["JavaScript (Advanced)"] }), formData, source)
    assert.strictEqual(result.ok, false)
    assert.match(result.warnings[0], /Advanced/)
  })

  it("flags an invented language proficiency but keeps one the source states", () => {
    const result = validateImprovedContent(
      content({
        languages: [
          { language: "English", proficiency: "Fluent" },
          { language: "German", proficiency: "Advanced" },
        ],
      }),
      formData,
      source,
    )
    assert.strictEqual(result.ok, false)
    assert.strictEqual(result.warnings.length, 1)
    assert.match(result.warnings[0], /German/)
  })

  it("flags a missing JD keyword planted in the summary or bullets without evidence", () => {
    const result = validateImprovedContent(
      content({
        professionalSummary: "Engineer with deep Kubernetes expertise.",
        experience: [{ role: "Dev", company: "Acme", dates: "", bullets: ["Applied microservices principles"] }],
      }),
      formData,
      source,
      ["Kubernetes", "Microservices", "React"],
    )
    assert.strictEqual(result.ok, false)
    assert.match(result.warnings.join(" "), /Kubernetes/)
    assert.match(result.warnings.join(" "), /Microservices/)
    // "React" is in the source, so surfacing it anywhere is legitimate.
    assert.ok(!result.warnings.join(" ").includes("React"))
  })

  it("enforceSourceEvidence removes unsupported skills and detaches invented proficiencies", () => {
    const cleaned = enforceSourceEvidence(
      content({
        skills: ["JavaScript", "Kubernetes", "Cloud Architecture & Performance Optimization"],
        languages: [
          { language: "English", proficiency: "Fluent" },
          { language: "German", proficiency: "Advanced" },
        ],
      }),
      formData,
      source,
    )
    // Fabricated skills removed; the user's own uncovered skill ("Figma") is appended back.
    assert.deepStrictEqual(cleaned.skills, ["JavaScript", "Figma"])
    assert.deepStrictEqual(cleaned.languages, [
      { language: "English", proficiency: "Fluent" },
      { language: "German" },
    ])
  })

  it("falls back to the user's own form skills when every output skill is fabricated", () => {
    const cleaned = enforceSourceEvidence(content({ skills: ["Kubernetes", "Terraform"] }), formData, source)
    assert.deepStrictEqual(cleaned.skills, formData.skills)
  })

  it("enforceSourceEvidence restores dropped source skills instead of shipping the loss", () => {
    const form: FormData = { ...formData, skills: ["JavaScript", "Docker", "Python", "Technical Leadership"] }
    const cleaned = enforceSourceEvidence(
      content({ skills: ["JavaScript", "Technical Leadership", "Kubernetes"] }),
      form,
      source,
    )
    // Kubernetes (unsupported) removed; Docker and Python (dropped) appended back verbatim.
    assert.deepStrictEqual(cleaned.skills, ["JavaScript", "Technical Leadership", "Docker", "Python"])
  })
})

/**
 * Cross-language, every lexical guard inverts: a correctly translated skill has no token in the
 * source, so "is this evidenced?" reads legitimate output as fabricated. That is how a PT resume
 * against an EN vacancy shipped its skills section back in Portuguese — each translated entry
 * deleted as unsupported, then each source entry restored verbatim as "dropped".
 */
describe("cross-language guards: a translated skills list is not treated as fabricated", () => {
  const source = "Acme — led the migration project. Team of 4 engineers. Reduced build time by 30%."
  const content = (overrides: Partial<ImprovedContent>): ImprovedContent => ({
    professionalSummary: "", experience: [], education: [], skills: [], ...overrides,
  })
  const ptSource = `Gestão de redes sociais e criação de conteúdos. Experiência profissional em marketing digital.
Competências: Gestão de redes sociais, copywriting, Google Analytics. Formação em Marketing.`
  const ptForm: FormData = {
    ...formData,
    skills: ["Gestão de redes sociais", "copywriting", "Google Analytics"],
  }
  const translated = content({
    skills: ["Social media management", "Copywriting", "Google Analytics"],
    languages: [{ language: "Portuguese", proficiency: "native" }],
  })

  it("keeps the translated skills and never restores the source-language ones", () => {
    const cleaned = enforceSourceEvidence(translated, ptForm, ptSource, "en")
    assert.deepStrictEqual(cleaned.skills, ["Social media management", "Copywriting", "Google Analytics"])
  })

  it("raises no fabrication warning for a faithful translation", () => {
    const result = validateImprovedContent(translated, ptForm, ptSource, ["Social media management"], "en")
    assert.deepStrictEqual(result.warnings, [])
  })

  it("still catches a wholesale drop of the skills section", () => {
    const result = validateImprovedContent(
      content({ skills: ["Copywriting"] }),
      ptForm,
      ptSource,
      [],
      "en",
    )
    assert.match(result.warnings.join(" "), /shrank/)
  })

  it("still enforces evidence when source and output share a language", () => {
    const cleaned = enforceSourceEvidence(content({ skills: ["Kubernetes", "JavaScript"] }), formData, source, "en")
    assert.ok(!cleaned.skills.includes("Kubernetes"))
  })
})

describe("skills casing is one convention across the list", () => {
  const content = (overrides: Partial<ImprovedContent>): ImprovedContent => ({
    professionalSummary: "", experience: [], education: [], skills: [], ...overrides,
  })
  it("leading-caps a lowercase entry and leaves self-cased names alone", () => {
    const form: FormData = { ...formData, skills: [] }
    const cleaned = enforceSourceEvidence(
      content({ skills: ["copywriting", "iOS", ".NET", "C#", "Google Analytics"] }),
      form,
      undefined,
    )
    assert.deepStrictEqual(cleaned.skills, ["Copywriting", "iOS", ".NET", "C#", "Google Analytics"])
  })
})

describe("bullet polish: no decorative result clauses, no repeated skills", () => {
  const marker = metricMarkerFor("en")

  it("cuts a dangling one-word gerund suffix", () => {
    assert.strictEqual(
      trimVagueResultClause("Deployed automated test suites across manufacturing environments, scaling."),
      "Deployed automated test suites across manufacturing environments.",
    )
  })

  it("cuts an unsubstantiated outcome clause", () => {
    assert.strictEqual(
      trimVagueResultClause("Rebuilt the release pipeline on parallel builds, improving delivery predictability"),
      "Rebuilt the release pipeline on parallel builds",
    )
    assert.strictEqual(
      trimVagueResultClause("Centralized documentation access, supporting users."),
      "Centralized documentation access.",
    )
  })

  it("cuts a clause hidden behind a lead-in conjunction", () => {
    assert.strictEqual(
      trimVagueResultClause("Migrated the billing service to Node.js, thereby accelerating feature delivery."),
      "Migrated the billing service to Node.js.",
    )
  })

  it("keeps a result clause that carries a real figure from the source", () => {
    const withFigure = "Rebuilt the release pipeline on parallel builds, cutting build time by 40%."
    assert.strictEqual(trimVagueResultClause(withFigure), withFigure)
  })

  // The observed failure: 8 of 8 bullets ended on an orphan gerund because the improver wrote
  // ", reaching [add metric]" and the marker strip then removed only the marker. A marker is not
  // a result — a clause holding nothing else goes with it, at improve time, before the strip.
  it("cuts a comma clause whose only result is the metric marker", () => {
    assert.strictEqual(
      trimVagueResultClause(`Managed the company's social media accounts, reaching ${marker}.`),
      "Managed the company's social media accounts.",
    )
    assert.strictEqual(
      trimVagueResultClause(`Wrote the monthly newsletter, generating ${marker}`),
      "Wrote the monthly newsletter",
    )
  })

  it("keeps a metric slot attached to the main clause", () => {
    const inMainClause = `Grew the newsletter audience by ${marker}.`
    assert.strictEqual(trimVagueResultClause(inMainClause), inMainClause)
  })

  it("no bullet survives ending on a bare gerund or a one-word tail", () => {
    const observed = [
      `Managed social media accounts, reaching ${marker}.`,
      `Produced monthly reports, informing ${marker}.`,
      "Coordinated three campaigns, contributing.",
      "Built the content calendar, maintaining",
    ]
    for (const bullet of observed) {
      const cleaned = trimVagueResultClause(bullet)
      assert.ok(
        !/,\s*(?:and|while|thereby|thus)?\s*[\p{L}]+(?:ing|ando|endo|indo)\s*[.;!?]?$/u.test(cleaned),
        `bullet still ends on a bare gerund: ${cleaned}`,
      )
      assert.ok(!/,\s*\S+\s*[.;!?]?$/.test(cleaned.replace(/,\s*\S+\s+\S+/, "")), `bullet ends on a one-word tail: ${cleaned}`)
    }
  })

  it("leaves structural commas and short bullets alone", () => {
    const listed = "Led the platform team across .NET, React and SQL."
    assert.strictEqual(trimVagueResultClause(listed), listed)
    const short = "Built tooling, scaling."
    assert.strictEqual(trimVagueResultClause(short), short)
  })

  it("drops a skill whose content another entry already carries", () => {
    const form: FormData = { ...formData, skills: [".NET/C#", "SQL"] }
    const cleaned = enforceSourceEvidence(
      {
        professionalSummary: "",
        experience: [],
        education: [],
        skills: [".NET/C#", "C#", "SQL", "SQL"],
      },
      form,
      "Senior developer. Skills: .NET/C#, SQL.",
    )
    assert.deepStrictEqual(cleaned.skills, [".NET/C#", "SQL"])
  })
})

describe("metric marker localization", () => {
  it("returns a language-appropriate marker", () => {
    assert.strictEqual(metricMarkerFor("pt"), "[adicionar métrica]")
    assert.strictEqual(metricMarkerFor("en"), "[add metric]")
    assert.strictEqual(metricMarkerFor("xx"), "[add metric]")
    assert.strictEqual(metricMarkerFor(undefined), "[add metric]")
  })
})
