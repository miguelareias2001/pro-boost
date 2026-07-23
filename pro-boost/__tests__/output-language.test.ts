import assert from "node:assert"
import { describe, it } from "node:test"
import { resolveOutputLanguage, detectLanguage } from "../lib/workflow/shared-templates"
import { metricMarkerFor } from "../lib/workflow/content-improver"

const JD_EN = `We are looking for a Senior Software Engineer. Requirements: 5+ years of experience with TypeScript. Responsibilities include leading a small team and shipping professional software. Skills: Node.js, React.`

const JD_PT = `Procuramos um Engenheiro de Software Sénior. Requisitos: experiência com TypeScript. Funções: liderar uma equipa pequena. Oferecemos formação contínua e valorizamos competências de comunicação e conhecimentos de React.`

const JD_DE = `Wir suchen einen Senior Software Engineer. Anforderungen: mehrjährige Berufserfahrung mit TypeScript. Aufgaben: Leitung eines kleinen Teams. Die Stelle erfordert gute Kenntnisse in React und Erfahrung mit Node.js.`

describe("resolveOutputLanguage", () => {
  it("derives the output language from the job description", () => {
    assert.strictEqual(resolveOutputLanguage(JD_EN), "en")
    assert.strictEqual(resolveOutputLanguage(JD_PT), "pt")
    assert.strictEqual(resolveOutputLanguage(JD_DE), "de")
  })

  it("lets a user override win over detection", () => {
    assert.strictEqual(resolveOutputLanguage(JD_EN, "pt"), "pt")
    assert.strictEqual(resolveOutputLanguage(JD_PT, "en"), "en")
    assert.strictEqual(resolveOutputLanguage(JD_PT, "pt-PT"), "pt")
  })

  it("ignores an unknown override and falls back to detection", () => {
    assert.strictEqual(resolveOutputLanguage(JD_PT, "xx"), "pt")
  })

  it("falls back to English for empty or undetectable text", () => {
    assert.strictEqual(resolveOutputLanguage(""), "en")
    assert.strictEqual(resolveOutputLanguage("lorem ipsum dolor sit amet"), "en")
  })
})

describe("detectLanguage on job-description text", () => {
  it("detects Italian JDs", () => {
    const jdIt = `Cerchiamo uno sviluppatore senior. Requisiti: esperienza con TypeScript. Responsabilità: guidare un piccolo team. La posizione richiede competenze professionali e formazione continua.`
    assert.strictEqual(detectLanguage(jdIt), "it")
  })
})

describe("metricMarkerFor", () => {
  it("localizes the gap marker by output language, with English fallback", () => {
    assert.strictEqual(metricMarkerFor("pt"), "[adicionar métrica]")
    assert.strictEqual(metricMarkerFor("it"), "[aggiungi una metrica]")
    assert.strictEqual(metricMarkerFor("xx"), "[add metric]")
    assert.strictEqual(metricMarkerFor(undefined), "[add metric]")
  })
})
