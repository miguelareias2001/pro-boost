import { logInfo, logWarn } from "./logger"

export interface VerificationResult {
  passed: boolean
  mismatches: VerificationMismatch[]
  warnings: string[]
}

export interface VerificationMismatch {
  field: string
  expected: string
  found: string | null
  severity: "error" | "warning"
}

interface ExtractedEntities {
  names: string[]
  emails: string[]
  phones: string[]
  companies: string[]
  schools: string[]
  dates: string[]
}

const PATTERNS = {
  email: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  phone: /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g,
  url: /https?:\/\/[^\s<>"{}|\\^`\[\]]+/g,
  date: /\b(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|\d{4})\b/gi,
}

/**
 * Extract named entities from resume text for verification
 */
function extractEntities(text: string): ExtractedEntities {
  const cleanText = text.replace(/\s+/g, " ").trim()

  // Extract emails
  const emailMatches = cleanText.match(PATTERNS.email) || []
  const emails = Array.from(new Set(emailMatches))

  // Extract phone numbers
  const phoneMatches = cleanText.match(PATTERNS.phone) || []
  const phones = Array.from(new Set(phoneMatches))

  // Extract dates
  const dateMatches = cleanText.match(PATTERNS.date) || []
  const dates = Array.from(new Set(dateMatches))

  // Extract company names (look for common patterns like "Worked at X", "X Inc", etc.)
  const companyPatterns = [
    /(?:worked|employed|at|@)\s+([A-Z][A-Za-z0-9&\s]{2,30})(?:\s|\.|,|$)/gi,
    /(?:company|employer):\s*([A-Z][A-Za-z0-9&\s]{2,30})/gi,
  ]
  const companyMatches: string[] = []
  for (const pattern of companyPatterns) {
    const matches = Array.from(cleanText.matchAll(pattern) || [])
    for (const m of matches) {
      if (m[1]) companyMatches.push(m[1].trim())
    }
  }
  const companies = Array.from(new Set(companyMatches))

  // Extract school names (look for patterns like "University of X", "X College")
  const schoolPatterns = [
    /\b(?:University|College|Institute|School|Academy)\s+(?:of\s+)?([A-Z][A-Za-z&\s]{2,40})/gi,
    /(?:Bachelors?|Masters?|MBA|PhD|Degree)\s+(?:from|at)\s+([A-Z][A-Za-z&\s]{2,40})/gi,
  ]
  const schoolMatches: string[] = []
  for (const pattern of schoolPatterns) {
    const matches = Array.from(cleanText.matchAll(pattern) || [])
    for (const m of matches) {
      if (m[1]) schoolMatches.push(m[1].trim())
    }
  }
  const schools = Array.from(new Set(schoolMatches))

  // Extract names (first line/heading patterns)
  const lines = cleanText.split("\n").map((l) => l.trim()).filter(Boolean)
  const names: string[] = []
  for (const line of lines.slice(0, 5)) {
    // Skip lines that are clearly headers, emails, or phone numbers
    if (line.length > 60 || line.toLowerCase().startsWith("resume") || PATTERNS.email.test(line)) continue
    // Look for capital case names (2-4 words, mostly capital letters)
    const words = line.split(/\s+/).filter((w) => /^[A-Z][a-z]+$/.test(w))
    if (words.length >= 2 && words.length <= 4) {
      names.push(words.join(" "))
    }
  }

  return { names, emails, phones, companies, schools, dates }
}

/**
 * Fuzzy string matching for company/school names (handles LLC, Inc, etc.)
 */
function fuzzyMatch(source: string, target: string): boolean {
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "")
  const s = normalize(source)
  const t = normalize(target)

  if (s === t) return true
  if (s.includes(t) || t.includes(s)) return true

  // Check for substantial overlap (75%)
  const longer = s.length > t.length ? s : t
  const shorter = s.length > t.length ? t : s
  if (shorter.length / longer.length > 0.75) return true

  return false
}

/**
 * Verify extracted data against source text
 */
export function verifyExtractedData(
  sourceText: string,
  extractedData: Record<string, unknown>,
  formData?: Record<string, unknown>
): VerificationResult {
  const entities = extractEntities(sourceText)
  const mismatches: VerificationMismatch[] = []
  const warnings: string[] = []

  // Verify name if provided in formData
  if (formData?.fullName && typeof formData.fullName === "string") {
    const fullName = formData.fullName as string
    const foundName = entities.names.some((n) => fuzzyMatch(n, fullName))
    if (!foundName) {
      mismatches.push({
        field: "fullName",
        expected: fullName,
        found: entities.names[0] || null,
        severity: "error",
      })
    }
  }

  // Verify email
  if (formData?.email && typeof formData.email === "string") {
    const email = formData.email as string
    const emailFound = entities.emails.some((e) => e.toLowerCase() === email.toLowerCase())
    if (!emailFound) {
      mismatches.push({
        field: "email",
        expected: email,
        found: entities.emails[0] || null,
        severity: "error",
      })
    }
  }

  // Verify phone
  if (formData?.phone && typeof formData.phone === "string") {
    const phone = formData.phone as string
    const phoneFound = entities.phones.some((p) => p.replace(/\D/g, "") === phone.replace(/\D/g, ""))
    if (!phoneFound) {
      mismatches.push({
        field: "phone",
        expected: phone,
        found: entities.phones[0] || null,
        severity: "warning", // Phone format can vary
      })
    }
  }

  // Verify companies in experience
  const experience = (extractedData.experience || formData?.experience) as Array<{ company?: string }> | undefined
  if (Array.isArray(experience)) {
    for (const exp of experience) {
      if (exp.company && typeof exp.company === "string") {
        const companyFound = entities.companies.some((c) => fuzzyMatch(c, exp.company!))
        if (!companyFound) {
          mismatches.push({
            field: "experience.company",
            expected: exp.company,
            found: entities.companies.join(", ") || null,
            severity: "error",
          })
        }
      }
    }
  }

  // Verify schools in education
  const education = (extractedData.education || formData?.education) as Array<{ school?: string }> | undefined
  if (Array.isArray(education)) {
    for (const edu of education) {
      if (edu.school && typeof edu.school === "string") {
        const schoolFound = entities.schools.some((s) => fuzzyMatch(s, edu.school!))
        if (!schoolFound) {
          mismatches.push({
            field: "education.school",
            expected: edu.school,
            found: entities.schools.join(", ") || null,
            severity: "error",
          })
        }
      }
    }
  }

  const hasErrors = mismatches.some((m) => m.severity === "error")
  const passed = !hasErrors

  if (mismatches.length > 0) {
    logWarn("[verify-extracted-data]", "Data verification failed", { mismatches, extracted: extractedData })
  } else {
    logInfo("[verify-extracted-data]", "Data verification passed")
  }

  return { passed, mismatches, warnings }
}
