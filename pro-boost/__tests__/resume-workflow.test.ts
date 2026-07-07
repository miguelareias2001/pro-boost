import { describe, it } from "node:test"
import assert from "node:assert/strict"

import { buildResumeImprovementPlan } from "../lib/workflow/resume-improvement"
import { runResumeImprovementWorkflow } from "../lib/workflow/resume-workflow"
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

describe("resume improvement workflow", () => {
  it("loops until a score of 85 or higher is reached", async () => {
    const scores = [72, 82, 88]
    const evaluateCalls: string[] = []
    const generateCalls: number[] = []

    const result = await runResumeImprovementWorkflow({
      formData,
      evaluationContext,
      targetScore: 88,
      maxIterations: 3,
      dependencies: {
        evaluate: async (resumeText) => {
          evaluateCalls.push(resumeText)
          const score = scores[evaluateCalls.length - 1] ?? 90
          return makeEvaluation(score, `score-${score}`)
        },
        generate: async ({ iteration }) => {
          generateCalls.push(iteration)
          return `<html><body><p>Resume attempt ${iteration} content</p></body></html>`
        },
        improveContent: async () => undefined,
      },
    })

    assert.strictEqual(result.reachedTarget, true)
    assert.strictEqual(result.finalEvaluation.overallScore, 88)
    assert.strictEqual(result.attempts.length, 3)
    assert.deepStrictEqual(generateCalls, [1, 2, 2])
    assert.strictEqual(result.winningIteration, 2)
    assert.ok(result.content.includes("Resume attempt 2"))
  })

  it("returns best effort when the score never reaches the threshold", async () => {
    const context: EvaluationSummary = { ...evaluationContext, sourceResumeText: "Original resume text" }

    const result = await runResumeImprovementWorkflow({
      formData,
      evaluationContext: context,
      targetScore: 85,
      maxIterations: 3,
      dependencies: {
        evaluate: async () => makeEvaluation(80, "score-80"),
        generate: async () => "<html><body><p>Resume attempt</p></body></html>",
        improveContent: async () => undefined,
      },
    })

    assert.strictEqual(result.reachedTarget, false)
    assert.strictEqual(result.finalEvaluation.overallScore, 80)
  })

  it("stops the improvement plan at the target score", () => {
    const plan = buildResumeImprovementPlan({
      initialScore: 72,
      improvementScores: [82, 88, 95],
      readinessLevels: ["good", "good", "excellent"],
      summaries: ["initial", "middle", "target"],
      targetScore: 88,
      maxIterations: 3,
    })

    assert.strictEqual(plan.reachedTarget, true)
    assert.strictEqual(plan.finalScore, 88)
    assert.strictEqual(plan.attempts.length, 3)
  })
})
