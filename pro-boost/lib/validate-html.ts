// lib/validate-html.ts
import { logInfo, logWarn } from "./logger"

/**
 * A print-CSS warning with an associated score penalty.
 */
interface PrintCssWarning {
  message: string
  penalty: number
}

/**
 * Result of validating AI-generated resume HTML.
 */
export interface ValidationResult {
  /** Whether the HTML passes all critical quality checks */
  valid: boolean
  /** Human-readable list of issues found */
  issues: string[]
  /** Whether any issues were automatically fixed */
  autoFixed: boolean
  /** The (possibly auto-fixed) HTML content */
  content: string
  /** Numeric quality score 0-100 for ranking outputs across retries */
  score: number
}

/** Design token definitions per style for verifying the AI applied the correct style */
const STYLE_DESIGN_TOKENS: Record<string, { headerBg: string; accent: string; fontStack: string }> = {
  modern: { headerBg: "#3B82F6", accent: "#2563EB", fontStack: "Arial" },
  classic: { headerBg: "#1E3A5F", accent: "#B8860B", fontStack: "Georgia" },
  minimal: { headerBg: "#111827", accent: "#6B7280", fontStack: "Arial" },
  corporate: { headerBg: "#0F4C75", accent: "#E07A5F", fontStack: "Arial" },
  vibrant: { headerBg: "#059669", accent: "#F59E0B", fontStack: "Arial" },
}

const MIN_TEXT_LENGTH = 200
const MAX_CONTENT_SIZE = 100_000 // 100KB
const REQUIRED_SECTIONS = ["header", "experience", "education", "skills"]

/**
 * Validates AI-generated resume HTML for quality, completeness, and correctness.
 *
 * @param content - The HTML string to validate (already sanitized)
 * @param style - The style that was requested (used to verify style token application)
 * @returns ValidationResult with valid flag, issues list, auto-fixed content, and quality score
 */
export function validateResumeHtml(content: string): ValidationResult {
  logInfo("[validate-html]", "HTML validation starting", { contentLength: content.length })

  const issues: string[] = []
  let autoFixed = false
  let html = content

  // --- 1. Size checks ---
  if (html.length === 0) {
    return { valid: false, issues: ["Empty content received from AI"], autoFixed: false, content: "", score: 0 }
  }
  if (html.length > MAX_CONTENT_SIZE) {
    issues.push(`Content exceeds maximum size (${Math.round(html.length / 1024)}KB > 100KB limit)`)
  }

  // --- 2. Text content density ---
  const textContent = extractTextContent(html)
  if (textContent.length < MIN_TEXT_LENGTH) {
    issues.push(`Content appears truncated — only ${textContent.length} characters of text (minimum: ${MIN_TEXT_LENGTH})`)
  }

  // --- 3. Well-formedness checks ---
  const wellFormedIssues = checkWellFormedness(html)
  issues.push(...wellFormedIssues.issues)
  if (wellFormedIssues.fixed !== html) {
    html = wellFormedIssues.fixed
    autoFixed = true
  }

  // --- 4. Required sections present ---
  const sectionIssues = checkRequiredSections(html, textContent)
  issues.push(...sectionIssues)

  // --- 5. Style token application ---
  const styleIssues = checkStyleTokens(html)
  issues.push(...styleIssues)

  // --- 6. CSS quality checks ---
  const cssIssues = checkCssQuality(html)
  issues.push(...cssIssues)

  // --- 7. Common LLM mistakes ---
  const llmIssues = checkLlmMistakes(html)
  issues.push(...llmIssues)

  // --- 8. Print CSS safety checks ---
  const printWarnings = checkPrintCssSafety(html)
  const printPenalty = printWarnings.reduce((sum, w) => sum + w.penalty, 0)
  issues.push(...printWarnings.map(w => w.message))

  // --- Scoring ---
  const score = computeQualityScore(html, textContent, issues, printPenalty)

  // Determine validity: critical issues = invalid
  const criticalIssues = issues.filter(isCriticalIssue)
  const valid = criticalIssues.length === 0

  if (issues.length > 0) {
    logWarn("[validate-html]", "Validation issues found", { issueCount: issues.length, criticalCount: criticalIssues.length, score })
  }
  logInfo("[validate-html]", "Validation result", { valid, score, autoFixed, issueCount: issues.length })

  return { valid, issues, autoFixed, content: html, score }
}

/**
 * Extracts visible text content from HTML (strips tags, decodes entities).
 */
export function extractTextContent(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "") // strip style blocks
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "") // strip scripts
    .replace(/<[^>]+>/g, " ") // strip tags
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Checks basic HTML well-formedness and attempts simple fixes.
 */
function checkWellFormedness(html: string): { issues: string[]; fixed: string } {
  const issues: string[] = []
  let fixed = html

  // Check for unclosed body/html tags
  const hasBodyOpen = /<body[\s>]/i.test(fixed)
  const hasBodyClose = /<\/body>/i.test(fixed)
  if (hasBodyOpen && !hasBodyClose) {
    fixed = fixed + "</body>"
    issues.push("Missing closing </body> tag — auto-fixed")
  }

  const hasHtmlClose = /<\/html>/i.test(fixed)
  if (/<html[\s>]/i.test(fixed) && !hasHtmlClose) {
    fixed = fixed + "</html>"
    issues.push("Missing closing </html> tag — auto-fixed")
  }

  // Check for mismatched div tags (count opens vs closes)
  const openDivs = (fixed.match(/<div[\s>]/gi) || []).length
  const closeDivs = (fixed.match(/<\/div>/gi) || []).length
  if (Math.abs(openDivs - closeDivs) > 3) {
    issues.push(`Significantly mismatched <div> tags (${openDivs} opens, ${closeDivs} closes)`)
  }

  // Check for broken DOCTYPE
  if (fixed.includes("<!DOCTYPE") && !fixed.includes("<!DOCTYPE html>")) {
    fixed = fixed.replace(/<!DOCTYPE[^>]*>/i, "<!DOCTYPE html>")
    issues.push("Malformed DOCTYPE declaration — auto-fixed")
  }

  return { issues, fixed }
}

/**
 * Checks that the resume contains the essential sections.
 */
function checkRequiredSections(html: string, textContent: string): string[] {
  const issues: string[] = []
  const lowerHtml = html.toLowerCase()
  const lowerText = textContent.toLowerCase()

  // Check for header/name presence
  if (!/<h1[\s>]/i.test(html) && !lowerHtml.includes("class=") && !lowerText.includes("resume")) {
    // More lenient: check if there's a prominent name-like element
    const hasNamePattern = /[A-Z][a-z]+\s[A-Z][a-z]+/.test(textContent)
    if (!hasNamePattern) {
      issues.push("Missing header section — no <h1> or name pattern found")
    }
  }

  // Check for experience-related keywords
  const experienceKeywords = ["experience", "employment", "work history", "professional experience", "career"]
  const hasExperience = experienceKeywords.some(kw => lowerHtml.includes(kw) || lowerText.includes(kw))
  if (!hasExperience) {
    issues.push("Missing experience section — no work history keywords found")
  }

  // Check for education keywords
  const educationKeywords = ["education", "degree", "university", "college", "bachelor", "master", "phd"]
  const hasEducation = educationKeywords.some(kw => lowerHtml.includes(kw) || lowerText.includes(kw))
  if (!hasEducation) {
    issues.push("Missing education section — no education keywords found")
  }

  // Check for skills keywords
  const skillsKeywords = ["skills", "competencies", "technologies", "tools", "proficiencies"]
  const hasSkills = skillsKeywords.some(kw => lowerHtml.includes(kw) || lowerText.includes(kw))
  if (!hasSkills) {
    issues.push("Missing skills section — no skills keywords found")
  }

  return issues
}

/**
 * Verifies that the AI applied the correct design tokens for the chosen style.
 * Parses the <!-- resume-style: X --> comment to determine which style was used.
 */
function checkStyleTokens(html: string): string[] {
  const issues: string[] = []
  const lowerHtml = html.toLowerCase()

  // Detect which style was applied via the HTML comment
  const styleMatch = html.match(/<!--\s*resume-style:\s*(modern|classic|minimal|corporate|vibrant)\s*-->/i)
  const styleName = styleMatch?.[1]?.toLowerCase() ?? "unknown"
  const tokens = STYLE_DESIGN_TOKENS[styleName]

  if (tokens) {
    // Verify at least one token from the correct style is present
    const hasHeaderBg = lowerHtml.includes(tokens.headerBg.toLowerCase()) ||
      lowerHtml.includes(tokens.headerBg.toLowerCase().replace("#", ""))
    const hasAccent = lowerHtml.includes(tokens.accent.toLowerCase()) ||
      lowerHtml.includes(tokens.accent.toLowerCase().replace("#", ""))

    if (!hasHeaderBg && !hasAccent) {
      issues.push(`Style token mismatch — style "${styleName}" chosen but neither headerBg ${tokens.headerBg} nor accent ${tokens.accent} found in HTML`)
    }
  } else {
    // Unknown style — fall back to lenient check (any known style color present)
    const allColors = Object.values(STYLE_DESIGN_TOKENS).flatMap(t => [t.headerBg.toLowerCase(), t.accent.toLowerCase()])
    const hasAnyStyleColor = allColors.some(c => lowerHtml.includes(c))
    if (!hasAnyStyleColor) {
      issues.push("No recognized style colors found in HTML — style tokens may not be applied")
    }
  }

  if (!lowerHtml.includes("font-family") && !lowerHtml.includes("fontFamily")) {
    issues.push("No font-family declarations found — style tokens may not be applied")
  }

  return issues
}

/**
 * Checks CSS quality in inline styles.
 */
function checkCssQuality(html: string): string[] {
  const issues: string[] = []

  // Find all inline styles
  const styleRegex = /style="([^"]*)"/gi
  let match: RegExpExecArray | null

  let brokenCssCount = 0
  let totalStyles = 0

  while ((match = styleRegex.exec(html)) !== null) {
    totalStyles++
    const styleValue = match[1]

    // Check for empty CSS properties: "color:;" or "font-size:px"
    if (/[a-z-]\s*:\s*;/i.test(styleValue) || /[a-z-]\s*:\s*px/i.test(styleValue)) {
      brokenCssCount++
    }
  }

  if (totalStyles > 0 && brokenCssCount > totalStyles * 0.2) {
    issues.push(`${brokenCssCount} elements have broken CSS properties (missing values)`)
  }

  // Check for color contrast issues: dark text on dark backgrounds
  const darkColors = ["#111827", "#1f2937", "#000000", "#1e3a8a", "#3730a3"]
  for (const color of darkColors) {
    // Look for elements that set both color and background to dark values
    const darkOnDarkRegex = new RegExp(
      `style="[^"]*background[^"]*${color}[^"]*color[^"]*${color}|style="[^"]*color[^"]*${color}[^"]*background[^"]*${color}`,
      "gi"
    )
    if (darkOnDarkRegex.test(html)) {
      issues.push(`Possible low-contrast text: color ${color} used on matching background`)
      break
    }
  }

  return issues
}

/**
 * Checks for common LLM generation mistakes.
 */
function checkLlmMistakes(html: string): string[] {
  const issues: string[] = []

  // Double-encoded entities in visible text
  if (/&amp;[a-z]+;/i.test(html) || /&amp;#\d+;/i.test(html)) {
    issues.push("Double-encoded HTML entities detected (e.g., &amp;nbsp; instead of &nbsp;)")
  }

  // Stray markdown artifacts
  if (/^#{1,6}\s/m.test(html.replace(/<[^>]+>/g, "\n"))) {
    issues.push("Markdown headings found in HTML output (# ## ###)")
  }

  // Orphaned angle brackets that aren't tags
  const orphanedLeft = (html.match(/<(?!\/?[a-zA-Z][^>]*>)/g) || []).length
  if (orphanedLeft > 5) {
    issues.push(`${orphanedLeft} orphaned < characters detected (broken markup)`)
  }

  // Table-based layout warning (bad for ATS)
  const tableCount = (html.match(/<table[\s>]/gi) || []).length
  if (tableCount > 3) {
    issues.push(`Heavy table usage (${tableCount} tables) — may harm ATS readability`)
  }

  // Truncation indicators
  if (html.includes("...") && html.endsWith("...")) {
    issues.push("Content appears to end with ellipsis — possible truncation")
  }

  // AI self-references
  const aiPatterns = ["as an ai", "i cannot", "i'm unable", "here is your", "here's your", "sure!", "certainly!"]
  const lowerHtml = html.toLowerCase()
  for (const pattern of aiPatterns) {
    if (lowerHtml.includes(pattern)) {
      issues.push(`AI self-reference detected: "${pattern}"`)
      break // one warning is enough
    }
  }

  return issues
}

/**
 * Checks for CSS patterns that cause problems in PDF rendering.
 * Returns soft warnings — these reduce score but never block validation.
 */
function checkPrintCssSafety(html: string): PrintCssWarning[] {
  const warnings: PrintCssWarning[] = []

  // --- Viewport-based height usage (100vh, min-height: 100vh, etc.) ---
  if (/\b\d*\.?\d+vh\b/.test(html)) {
    warnings.push({
      message: "HTML uses viewport-based heights (vh units) which cause PDF page overflow. Use fixed pixel values instead.",
      penalty: 5,
    })
  }

  // --- Missing break-inside/avoid ---
  const hasBreakInside = /break-inside\s*:\s*avoid/i.test(html)
  const hasPageBreakInside = /page-break-inside\s*:\s*avoid/i.test(html)
  if (!hasBreakInside && !hasPageBreakInside) {
    warnings.push({
      message: "Missing break-inside/page-break-inside CSS rules. Sections may split across PDF pages.",
      penalty: 3,
    })
  }

  // --- Fixed/sticky positioning ---
  if (/position\s*:\s*(fixed|sticky)/i.test(html)) {
    warnings.push({
      message: "HTML uses position: fixed/sticky which breaks PDF rendering. Use static or relative positioning.",
      penalty: 5,
    })
  }

  // --- External font references ---
  const hasGoogleFonts = /googleapis\.com|fonts\.googleapis/i.test(html)
  const hasFontImport = /@import\s+url/i.test(html) && /font/i.test(html)
  const hasCdnFontUrl = /https?:\/\/[^'"\s]*cdn[^'"\s]*font/i.test(html)
  if (hasGoogleFonts || hasFontImport || hasCdnFontUrl) {
    warnings.push({
      message: "HTML references external fonts which are unavailable in PDF rendering. Use system font stacks.",
      penalty: 3,
    })
  }

  return warnings
}

/**
 * Determines if an issue is critical (should block serving the output).
 */
function isCriticalIssue(issue: string): boolean {
  const criticalPatterns = [
    "Empty content",
    "truncated — only",
    "Missing closing",
    "orphaned <",
    "AI self-reference",
  ]
  return criticalPatterns.some(pattern => issue.toLowerCase().includes(pattern.toLowerCase()))
}

/**
 * Computes a numeric quality score (0-100) for ranking outputs across retries.
 */
function computeQualityScore(
  html: string,
  textContent: string,
  issues: string[],
  printPenalty: number = 0
): number {
  let score = 100

  // Penalize for each issue
  score -= issues.length * 5

  // Apply print-CSS-specific penalties
  score -= printPenalty

  // Bonus for text density
  if (textContent.length > 1000) score += 10
  if (textContent.length > 2000) score += 5

  // Bonus for design token presence (style-aware)
  const lowerHtml = html.toLowerCase()
  const styleMatch = html.match(/<!--\s*resume-style:\s*(modern|classic|minimal|corporate|vibrant)\s*-->/i)
  const styleName = styleMatch?.[1]?.toLowerCase() ?? "unknown"
  const tokens = STYLE_DESIGN_TOKENS[styleName]
  if (tokens) {
    if (lowerHtml.includes(tokens.headerBg.toLowerCase())) score += 5
    if (lowerHtml.includes(tokens.accent.toLowerCase())) score += 5
  }
  if (lowerHtml.includes("font-family")) score += 5

  // Bonus for semantic HTML
  const semanticTags = ["<section", "<header", "<footer", "<article", "<main"]
  for (const tag of semanticTags) {
    if (html.toLowerCase().includes(tag)) score += 2
  }

  return Math.max(0, Math.min(100, score))
}
