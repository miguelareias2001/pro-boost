import assert from "node:assert"
import { describe, it } from "node:test"
import { resolveOutputLanguage, detectLanguage, metricMarkerFor, localizeDateString, localizeLanguageName, localizeProficiency } from "../lib/workflow/shared-templates"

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

/**
 * The factual sections (dates, education, languages) come from /form and never pass through the
 * improver, so no prompt rule can translate them. A PT resume against an EN vacancy shipped
 * "Setembro 2023 – Presente" and "Português (língua materna)" inside an English document.
 */
describe("localizeDateString", () => {
  it("translates month names and the present token into the output language", () => {
    assert.strictEqual(localizeDateString("Setembro 2023 – Presente", "en"), "September 2023 – Present")
    assert.strictEqual(localizeDateString("September 2023 - Present", "pt"), "setembro 2023 - Presente")
    assert.strictEqual(localizeDateString("janvier 2019 — aujourd'hui", "en"), "January 2019 — Present")
  })

  it("keeps an abbreviation abbreviated and leaves everything else byte-identical", () => {
    assert.strictEqual(localizeDateString("Jan 2020 – Dec 2022", "en"), "Jan 2020 – Dec 2022")
    assert.strictEqual(localizeDateString("Set 2023 – atualmente", "en"), "Sep 2023 – Present")
    assert.strictEqual(localizeDateString("09/2023 – 12/2024", "en"), "09/2023 – 12/2024")
    assert.strictEqual(localizeDateString("2019 – 2022", "pt"), "2019 – 2022")
    assert.strictEqual(localizeDateString("", "en"), "")
  })

  it("does not touch a word that is not a month or a present token", () => {
    assert.strictEqual(localizeDateString("Verão de 2021", "en"), "Verão de 2021")
  })
})

describe("localizeLanguageName / localizeProficiency", () => {
  it("translates language names both ways", () => {
    assert.strictEqual(localizeLanguageName("Português", "en"), "Portuguese")
    assert.strictEqual(localizeLanguageName("Inglês", "en"), "English")
    assert.strictEqual(localizeLanguageName("English", "pt"), "Inglês")
  })

  it("translates proficiency levels and passes CEFR codes through", () => {
    assert.strictEqual(localizeProficiency("língua materna", "en"), "native")
    assert.strictEqual(localizeProficiency("básico", "en"), "basic")
    assert.strictEqual(localizeProficiency("native", "pt"), "língua materna")
    assert.strictEqual(localizeProficiency("b2", "en"), "B2")
  })

  it("leaves an unrecognised value alone rather than guessing", () => {
    assert.strictEqual(localizeLanguageName("Mirandês", "en"), "Mirandês")
    assert.strictEqual(localizeProficiency("technical reading only", "en"), "technical reading only")
  })
})
