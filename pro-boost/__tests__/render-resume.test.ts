import assert from "node:assert"
import { describe, it } from "node:test"
import sanitizeHtml from "sanitize-html"
import { renderResumeHtml, type RenderInput } from "../lib/render/render-resume"
import { STYLE_NAMES, type StyleName } from "../lib/render/styles"
import { escapeHtml } from "../lib/render/escape"
import { SANITIZE_CONFIG } from "../lib/sanitize-config"
import type { ImprovedContent } from "../lib/workflow/content-improver"

const CONTENT: ImprovedContent = {
  professionalSummary:
    "Senior Software Engineer with 8 years building distributed systems. Led a migration that cut p95 latency by 67%.",
  experience: [
    {
      role: "Senior Software Engineer",
      company: "TechCorp Inc.",
      dates: "Jan 2021 - Present",
      bullets: [
        "Architected a real-time pipeline processing 10M+ events/day.",
        "Reduced p95 latency by 67% across 3 services.",
      ],
    },
    {
      role: "Software Engineer",
      company: "DataFlow Systems",
      dates: "Jun 2018 - Dec 2020",
      bullets: ["Built REST APIs serving 2M requests/day."],
    },
  ],
  education: [{ degree: "BSc Computer Science", school: "University of Lisbon", year: "2018" }],
  skills: ["Python", "Go", "Kubernetes", "AWS", "PostgreSQL"],
}

const CONTACT = {
  fullName: "John Anderson",
  email: "john.anderson@example.com",
  phone: "+351 912 345 678",
  city: "Lisbon, Portugal",
}

function baseInput(overrides: Partial<RenderInput> = {}): RenderInput {
  return { content: CONTENT, contact: CONTACT, style: "modern", language: "en", ...overrides }
}

describe("renderResumeHtml — structure", () => {
  it("renders all five presets without throwing, each carrying its own marker", () => {
    for (const style of STYLE_NAMES) {
      const html = renderResumeHtml(baseInput({ style }))
      assert.ok(html.length > 500, `${style} produced suspiciously short output`)
      assert.match(html, new RegExp(`^<!DOCTYPE html>\\n<!-- resume-style: ${style} -->\\n`))
    }
  })

  it("emits the marker on line 2, which is where the PDF route reads it", () => {
    const lines = renderResumeHtml(baseInput()).split("\n")
    assert.strictEqual(lines[1], "<!-- resume-style: modern -->")
  })

  it("falls back to modern for an unknown style rather than rendering undefined tokens", () => {
    const html = renderResumeHtml(baseInput({ style: "creative" as unknown as StyleName }))
    assert.match(html, /<!-- resume-style: modern -->/)
    assert.ok(!html.includes("undefined"), "an unresolved token leaked into the document")
  })

  it("includes the content and the localized headings", () => {
    const html = renderResumeHtml(baseInput())
    assert.ok(html.includes("John Anderson"))
    assert.ok(html.includes("TechCorp Inc."))
    assert.ok(html.includes("Architected a real-time pipeline processing 10M+ events/day."))
    for (const heading of ["Professional Summary", "Experience", "Education", "Skills"]) {
      assert.ok(html.includes(heading), `missing heading: ${heading}`)
    }
  })

  it("uses Portuguese headings for pt and never the English ones", () => {
    const html = renderResumeHtml(baseInput({ language: "pt" }))
    for (const heading of ["Resumo Profissional", "Experiência", "Formação", "Competências"]) {
      assert.ok(html.includes(heading), `missing heading: ${heading}`)
    }
    assert.ok(!html.includes("Professional Summary"))
  })

  it("falls back to English headings for an unsupported language", () => {
    const html = renderResumeHtml(baseInput({ language: "zz" }))
    assert.ok(html.includes("Professional Summary"))
  })

  it("is single-column and ATS-safe: no layout tables, no svg, no scripts", () => {
    const html = renderResumeHtml(baseInput())
    assert.ok(!/<table[\s>]/i.test(html), "layout table found")
    assert.ok(!/<svg[\s>]/i.test(html), "svg found")
    assert.ok(!/<script[\s>]/i.test(html), "script found")
    assert.ok(!/grid-template-columns/i.test(html), "multi-column grid found")
  })

  it("keeps each experience entry from splitting across a PDF page break", () => {
    const html = renderResumeHtml(baseInput())
    const breaks = html.match(/page-break-inside:avoid/g) ?? []
    assert.ok(breaks.length >= CONTENT.experience.length, "not every entry is break-protected")
  })
})

describe("renderResumeHtml — certifications, languages, projects", () => {
  const WITH_EXTRAS: ImprovedContent = {
    ...CONTENT,
    certifications: [
      { name: "AWS Certified Solutions Architect", issuer: "Amazon Web Services", year: "2023" },
      { name: "Certified Kubernetes Administrator" },
    ],
    languages: [
      { language: "English", proficiency: "Native" },
      { language: "Portuguese", proficiency: "Fluent" },
      { language: "Spanish" },
    ],
    projects: [
      {
        name: "Realtime Analytics Dashboard",
        description: "Open-source dashboard for streaming metrics.",
        bullets: ["Handled 5k concurrent viewers.", "Adopted by 12 teams."],
      },
    ],
  }

  it("renders the three new sections with localized headings and content in modern and classic", () => {
    for (const style of ["modern", "classic"] as StyleName[]) {
      const html = renderResumeHtml(baseInput({ content: WITH_EXTRAS, style }))
      for (const heading of ["Certifications", "Languages", "Projects"]) {
        assert.ok(html.includes(heading), `${style}: missing heading ${heading}`)
      }
      assert.ok(html.includes("AWS Certified Solutions Architect"), `${style}: missing certification`)
      assert.ok(html.includes("Amazon Web Services"), `${style}: missing issuer`)
      assert.ok(html.includes("English (Native)"), `${style}: missing language with proficiency`)
      // A language without a stated proficiency must not gain invented parentheses.
      assert.ok(html.includes("Spanish") && !html.includes("Spanish ("), `${style}: proficiency invented`)
      assert.ok(html.includes("Realtime Analytics Dashboard"), `${style}: missing project`)
      assert.ok(html.includes("Handled 5k concurrent viewers."), `${style}: missing project bullet`)
    }
  })

  it("uses the localized headings for pt and never the English ones", () => {
    const html = renderResumeHtml(baseInput({ content: WITH_EXTRAS, language: "pt" }))
    for (const heading of ["Certificações", "Idiomas", "Projetos"]) {
      assert.ok(html.includes(heading), `missing heading: ${heading}`)
    }
    for (const english of ["Certifications", "Languages", "Projects"]) {
      assert.ok(!html.includes(english), `English heading leaked: ${english}`)
    }
  })

  it("renders no certifications/languages/projects headings when the fields are absent", () => {
    const html = renderResumeHtml(baseInput())
    for (const heading of ["Certifications", "Languages", "Projects"]) {
      assert.ok(!html.includes(heading), `empty section heading was rendered: ${heading}`)
    }
  })

  it("renders no such headings when the fields are present but empty", () => {
    const html = renderResumeHtml(
      baseInput({ content: { ...CONTENT, certifications: [], languages: [], projects: [] } }),
    )
    for (const heading of ["Certifications", "Languages", "Projects"]) {
      assert.ok(!html.includes(heading), `empty section heading was rendered: ${heading}`)
    }
  })

  it("escapes an XSS payload injected through a certification name or project description", () => {
    const payload = "<script>alert(1)</script>"
    const inputs: RenderInput[] = [
      baseInput({ content: { ...CONTENT, certifications: [{ name: payload, issuer: payload, year: payload }] } }),
      baseInput({ content: { ...CONTENT, languages: [{ language: payload, proficiency: payload }] } }),
      baseInput({
        content: { ...CONTENT, projects: [{ name: payload, description: payload, bullets: [payload] }] },
      }),
    ]
    for (const input of inputs) {
      const html = renderResumeHtml(input)
      assert.ok(!/<script/i.test(html), "script tag survived")
      assert.ok(html.includes("&lt;script&gt;"), "payload was not escaped")
    }
  })
})

describe("renderResumeHtml — determinism", () => {
  it("produces byte-identical output for identical input", () => {
    assert.strictEqual(renderResumeHtml(baseInput()), renderResumeHtml(baseInput()))
  })

  it("produces byte-identical output across all presets on repeat", () => {
    for (const style of STYLE_NAMES) {
      assert.strictEqual(
        renderResumeHtml(baseInput({ style })),
        renderResumeHtml(baseInput({ style })),
        `${style} is not deterministic`,
      )
    }
  })
})

describe("renderResumeHtml — no images", () => {
  // The photo feature was removed for the ATS floor (spec §4). The renderer must
  // never emit an <img> again — this guards against the feature creeping back.
  it("never emits an <img>", () => {
    assert.ok(!/<img/i.test(renderResumeHtml(baseInput())))
  })
})

describe("renderResumeHtml — XSS", () => {
  const PAYLOADS = [
    "<script>alert(1)</script>",
    '"><script>alert(1)</script>',
    "<img src=x onerror=alert(1)>",
    "<svg/onload=alert(1)>",
    "javascript:alert(1)",
    "' onmouseover='alert(1)",
  ]

  it("escapes a payload injected through a bullet", () => {
    for (const payload of PAYLOADS) {
      const content: ImprovedContent = {
        ...CONTENT,
        experience: [{ role: "Engineer", company: "Acme", dates: "2020", bullets: [payload] }],
      }
      const html = renderResumeHtml(baseInput({ content }))
      const escaped = escapeHtml(payload)
      assert.ok(html.includes(escaped), `payload was dropped rather than escaped: ${payload}`)
      // Only meaningful when escaping actually changes the string. "javascript:alert(1)" has
      // no HTML metacharacters, so it is byte-identical escaped — and inert, because it
      // lands in <li> text and never in an href. The tag checks below are what cover it.
      if (escaped !== payload) {
        assert.ok(!html.includes(payload), `payload survived unescaped: ${payload}`)
      }
      assert.ok(!/<script/i.test(html), `executable script produced by: ${payload}`)

      // Assert on TAGS, not on the raw string: an escaped payload legitimately contains the
      // characters "onerror=" as inert text, so a blanket /\son\w+=/ regex reports a false
      // positive. What actually matters is that no tag carries an event-handler attribute,
      // so check inside real tags only.
      const tags = html.match(/<[a-z][^>]*>/gi) ?? []
      for (const tag of tags) {
        assert.ok(!/\son\w+\s*=/i.test(tag), `event handler in tag ${tag} produced by: ${payload}`)
      }
      assert.ok(!tags.some((t) => /^<(script|svg|iframe)\b/i.test(t)), `dangerous tag produced by: ${payload}`)
      assert.ok(
        !tags.some((t) => /(href|src)\s*=\s*["']?\s*javascript:/i.test(t)),
        `javascript: URI reached an attribute via: ${payload}`,
      )
    }
  })

  it("escapes payloads injected through every other content field", () => {
    const payload = "<script>alert(1)</script>"
    const inputs: RenderInput[] = [
      baseInput({ content: { ...CONTENT, professionalSummary: payload } }),
      baseInput({ content: { ...CONTENT, skills: [payload] } }),
      baseInput({
        content: { ...CONTENT, education: [{ degree: payload, school: payload, year: payload }] },
      }),
      baseInput({
        content: { ...CONTENT, experience: [{ role: payload, company: payload, dates: payload, bullets: [] }] },
      }),
      baseInput({ contact: { ...CONTACT, fullName: payload } }),
      baseInput({ contact: { ...CONTACT, email: payload, city: payload } }),
    ]
    for (const input of inputs) {
      const html = renderResumeHtml(input)
      assert.ok(!/<script/i.test(html), "script tag survived")
      assert.ok(html.includes("&lt;script&gt;"), "payload was not escaped")
    }
  })

  it("keeps the doctype and style marker when sanitizeFragment is used", () => {
    // Regression guard: sanitize-html strips comments AND the doctype. Running it over the
    // whole document deletes the "<!-- resume-style: NAME -->" marker on line 2 that the PDF
    // route reads, which is why the sanitizer is scoped to the body fragment.
    const html = renderResumeHtml(
      baseInput({ sanitizeFragment: (fragment) => sanitizeHtml(fragment, SANITIZE_CONFIG) }),
    )
    assert.ok(html.startsWith("<!DOCTYPE html>"), "doctype was lost")
    assert.strictEqual(html.split("\n")[1], "<!-- resume-style: modern -->", "style marker was lost")
    assert.ok(html.includes("John Anderson"), "body was destroyed")
    assert.ok(html.includes("TechCorp Inc."), "experience section was destroyed")
  })

  it("survives the production sanitize pass without losing structure", () => {
    // The renderer is the primary XSS boundary; sanitize-html is the second layer. This
    // asserts the two agree — sanitize must find nothing to strip from our own output.
    const html = renderResumeHtml(
      baseInput({
        content: { ...CONTENT, professionalSummary: "<script>alert(1)</script> and a & b < c" },
      }),
    )
    const sanitized = sanitizeHtml(html, SANITIZE_CONFIG)
    assert.ok(!/<script/i.test(sanitized))
    assert.ok(sanitized.includes("John Anderson"), "sanitize destroyed the document body")
    assert.ok(sanitized.includes("TechCorp Inc."), "sanitize destroyed the experience section")
  })
})

describe("renderResumeHtml — degenerate input", () => {
  it("renders without throwing when every content array is empty", () => {
    const empty: ImprovedContent = {
      professionalSummary: "",
      experience: [],
      education: [],
      skills: [],
    }
    const html = renderResumeHtml(baseInput({ content: empty }))
    assert.ok(html.includes("John Anderson"), "header should still render")
    assert.ok(!html.includes("<ul"), "no empty list should be emitted")
  })

  it("tolerates non-array fields arriving from localStorage", () => {
    const malformed = {
      professionalSummary: "Summary.",
      experience: { role: "not an array" },
      education: null,
      skills: "Python, Go",
    } as unknown as ImprovedContent
    const html = renderResumeHtml(baseInput({ content: malformed }))
    assert.ok(html.includes("Summary."))
    assert.ok(!html.includes("undefined"))
  })

  it("omits a section entirely rather than rendering an empty heading", () => {
    const noSkills: ImprovedContent = { ...CONTENT, skills: [] }
    const html = renderResumeHtml(baseInput({ content: noSkills }))
    assert.ok(!html.includes("Skills"), "an empty Skills section was rendered")
    assert.ok(html.includes("Experience"), "a populated section was wrongly dropped")
  })

  it("skips missing optional contact fields without leaving stray separators", () => {
    const html = renderResumeHtml(baseInput({ contact: { fullName: "Jane", email: "j@e.com", phone: "" } }))
    assert.ok(!html.includes("| |"))
    assert.ok(!/\|\s*<\/p>/.test(html))
  })
})
