import assert from "node:assert"
import { describe, it } from "node:test"
import { findMarkerGaps, applyGapFills, stripMarkers, stripAllMarkers } from "../lib/workflow/gap-markers"
import type { ImprovedContent } from "../lib/workflow/content-improver"

const CONTENT: ImprovedContent = {
  professionalSummary: "Engineer with [add metric] years of experience.",
  experience: [
    {
      role: "Engineer",
      company: "Acme",
      dates: "2020–2024",
      bullets: ["Cut deployment time by [add metric]", "Led the platform migration"],
    },
  ],
  education: [{ degree: "BSc", school: "IST", year: "2020" }],
  skills: ["TypeScript"],
  projects: [
    {
      name: "Dashboard",
      description: "Serves [adicionar métrica] users daily",
      bullets: ["Reduced load time by [add metric]"],
    },
  ],
}

describe("findMarkerGaps", () => {
  it("finds gaps across summary, experience bullets and projects, any marker language", () => {
    const gaps = findMarkerGaps(CONTENT)
    assert.deepStrictEqual(
      gaps.map((g) => g.id),
      ["summary", "exp-0-0", "proj-0-desc", "proj-0-0"],
    )
    assert.strictEqual(gaps[1].label, "Engineer — Acme")
  })

  it("returns no gaps for clean content", () => {
    const clean = stripAllMarkers(CONTENT)
    assert.deepStrictEqual(findMarkerGaps(clean), [])
  })
})

describe("applyGapFills", () => {
  it("replaces the marker with the user's figure and leaves skipped gaps untouched", () => {
    const filled = applyGapFills(CONTENT, { "exp-0-0": "40%", "proj-0-desc": "10k" })
    assert.strictEqual(filled.experience[0].bullets[0], "Cut deployment time by 40%")
    assert.strictEqual(filled.projects?.[0].description, "Serves 10k users daily")
    assert.ok(filled.professionalSummary.includes("[add metric]"))
  })

  it("ignores empty and whitespace-only fills", () => {
    const filled = applyGapFills(CONTENT, { "exp-0-0": "  " })
    assert.strictEqual(filled.experience[0].bullets[0], CONTENT.experience[0].bullets[0])
  })
})

describe("stripMarkers", () => {
  it("removes the marker and the dangling connector, keeping the bullet qualitative", () => {
    assert.strictEqual(stripMarkers("Cut deployment time by [add metric]"), "Cut deployment time")
    assert.strictEqual(stripMarkers("Cut deployment time by [add metric]."), "Cut deployment time.")
    assert.strictEqual(stripMarkers("Reduzi o tempo de deploy em [adicionar métrica]"), "Reduzi o tempo de deploy")
  })

  it("leaves marker-free text unchanged", () => {
    assert.strictEqual(stripMarkers("Led the platform migration"), "Led the platform migration")
  })

  it("removes a mid-sentence connector together with the marker (no 'by through')", () => {
    assert.strictEqual(
      stripMarkers("Mentored two junior developers, reducing issue resolution time by [add metric] through structured code review"),
      "Mentored two junior developers, reducing issue resolution time through structured code review",
    )
    assert.strictEqual(
      stripMarkers("Reduzi o tempo de resolução em [adicionar métrica] através de revisões estruturadas"),
      "Reduzi o tempo de resolução através de revisões estruturadas",
    )
  })

  it("keeps the space before dot-initial tokens like .NET", () => {
    assert.strictEqual(
      stripMarkers("Delivered services across .NET/C# and C++ stacks by [add metric]"),
      "Delivered services across .NET/C# and C++ stacks",
    )
    assert.strictEqual(
      stripMarkers("Leveraged [add metric] years across .NET/C# platforms."),
      "Leveraged years across .NET/C# platforms.",
    )
  })

  it("removes unknown bracketed placeholders, not just the metric markers", () => {
    assert.strictEqual(stripMarkers("[add dates]"), "")
    assert.strictEqual(stripMarkers("BSc — IST ([add year])"), "BSc — IST")
  })
})

describe("stripAllMarkers", () => {
  it("guarantees no marker survives anywhere in the content", () => {
    const clean = stripAllMarkers(CONTENT)
    const all = JSON.stringify(clean)
    assert.ok(!all.includes("[add metric]"))
    assert.ok(!all.includes("[adicionar métrica]"))
  })

  it("drops bullets that were only a marker", () => {
    const clean = stripAllMarkers({
      ...CONTENT,
      experience: [{ role: "X", company: "Y", dates: "", bullets: ["[add metric]"] }],
    })
    assert.deepStrictEqual(clean.experience[0].bullets, [])
  })
})
