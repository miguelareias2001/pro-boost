// Shared types for the Pro Boost application
export type DocumentType = "resume"

export interface FormData {
  // Personal information - always required
  fullName: string
  email: string
  phone: string
  address: string
  website: string
  linkedin: string

  // Professional information - used in resume header and evaluation context
  jobTitle: string
  company: string
  department: string

  // Resume-specific fields
  professionalSummary: string
  experience: ExperienceEntry[]
  education: EducationEntry[]
  skills: string[]


  // Optional template preset chosen in /form (modern|classic|minimal|corporate|vibrant).
  // When absent the model picks based on industry. Persists via localStorage.
  preferredStyle?: string
}

export interface ExperienceEntry {
  company: string
  position: string
  duration: string
  description: string
}

export interface EducationEntry {
  institution: string
  degree: string
  year: string
}

export interface APIError {
  error: string
  details?: string
}

/** Credit balance shape returned by /api/credits/balance and used across the UI. */
export interface CreditBalanceData {
  total: number
  used: number
  remaining: number
}

export interface GenerateDocumentRequest {
  type: DocumentType
  formData: FormData
  /** Improved (and gap-filled) content from the /form review step — when present the
   *  server skips the improve call and only renders + rescores. */
  improvedContent?: import("@/lib/workflow/content-improver").ImprovedContent
}

export interface GeneratedFile {
  id: string
  type: DocumentType
  variation: 1
  filename: string
  content: string
  format: "pdf"
  size: string
}

export interface GenerateDocumentResponse {
  content: string
  type: DocumentType
  variation: 1
  attempts?: ResumeWorkflowAttempt[]
  finalEvaluation?: EnhancedEvaluateResumeResponse
  scoreRegressed?: boolean
  reachedTarget?: boolean
  targetScore?: number
  maxIterations?: number
  winningIteration?: number
  error?: string
}

// Resume Evaluation Feature Types
export interface EvaluationCriterion {
  id: string
  label: string
  description: string
  // Weight in percentage terms. The backend will normalize to 100 if needed.
  weight: number
}

export interface EvaluateResumeRequest {
  resumeText: string
  jobDescription?: string
  targetRole?: string
  seniority?: "junior" | "mid" | "senior" | "lead"
  criteria?: EvaluationCriterion[]
}

// Enhanced evaluation types with sub-dimensions
export interface SubDimension {
  id: string
  label: string
  score: number // 0 - 10
  feedback: string
}

export interface EnhancedEvaluateResumeResponseCriterion {
  id: string
  label: string
  subDimensions: SubDimension[]
  score: number // 0 - 10 (weighted average of sub-dimensions)
  feedback: string
  priority: "high" | "medium" | "low"
}

export type ReadinessLevel = "not-ready" | "needs-work" | "good" | "excellent"

export type DetectedLanguage = "pt" | "en" | "es" | "fr" | "de" | "it" | "other"

export interface EvaluationMetadata {
  promptVersion: string
  model: string
  timestamp: string
  promptDescription?: string
}

export interface KeywordMatch {
  matched: string[]
  missing: string[]
}

export interface RoadmapAction {
  phase: "immediate" | "short-term" | "long-term"
  action: string
  impact: "high" | "medium" | "low"
  estimatedTime: string
}

export interface EnhancedEvaluateResumeResponse {
  overallScore: number // 0 - 100
  criteria: EnhancedEvaluateResumeResponseCriterion[]
  detectedLanguage?: DetectedLanguage // output language for the whole pipeline — the JD's language, not the resume's (spec §4)
  readinessLevel: ReadinessLevel
  atsScore: number // 0 - 100
  keywordMatch: KeywordMatch
  roleAlignment?: number // 0 - 100 (only if job description provided)
  improvementRoadmap: RoadmapAction[]
  competitiveAdvantage: string[]
  redFlags: string[]
  strengths: string[]
  improvements: string[]
  quickWins: string[]
  atsTips: string[]
  summary: string
  targetRole?: string
  seniority?: "junior" | "mid" | "senior" | "lead"
  jobDescription?: string
  extractedData?: ExtractedResumeData // AI-extracted structured resume data
  sourceResumeText?: string
  // Raw model output if needed for debugging
  raw?: unknown
  error?: string
  metadata?: EvaluationMetadata
}

export interface ResumeWorkflowAttempt {
  iteration: number
  score: number
  readinessLevel: ReadinessLevel | "unknown"
  summary: string
}

export interface ResumeWorkflowResponse {
  content: string
  type: DocumentType
  variation: 1
  finalEvaluation: EnhancedEvaluateResumeResponse
  attempts: ResumeWorkflowAttempt[]
  /** The rescore came in BELOW the original score. Reported, never hidden — the before/after
   *  card must not paint a drop as an improvement (spec §5, honest calibration). */
  scoreRegressed: boolean
  reachedTarget: boolean
  targetScore: number
  maxIterations: number
  winningIteration: number
  error?: string
}

// Extracted resume data from AI evaluation - mirrors FormData structure
// These interfaces use optional fields and different naming than the form's ExperienceEntry/EducationEntry
export interface ExtractedExperienceEntry {
  company?: string
  role?: string
  startDate?: string
  endDate?: string | null
  isCurrent?: boolean
  description?: string
}

export interface ExtractedEducationEntry {
  school?: string
  degree?: string
  field?: string
  startDate?: string
  endDate?: string
  gpa?: string
}

export interface ExtractedCertificationEntry {
  name?: string
  issuer?: string
  year?: string
}

export interface ExtractedLanguageEntry {
  language?: string
  proficiency?: string
}

export interface ExtractedProjectEntry {
  name?: string
  description?: string
  bullets?: string[]
}

export interface ExtractedResumeData {
  fullName?: string
  email?: string
  phone?: string
  address?: string
  linkedin?: string
  website?: string
  jobTitle?: string
  company?: string
  department?: string
  professionalSummary?: string
  experience: ExtractedExperienceEntry[]
  education: ExtractedEducationEntry[]
  skills: string[]
  certifications?: ExtractedCertificationEntry[]
  languages?: ExtractedLanguageEntry[]
  projects?: ExtractedProjectEntry[]
  preferredStyle?: string // template preset chosen in /form (modern|classic|minimal|corporate|vibrant)
  // TODO(Delta F): certifications/languages/projects edited here do not yet reach the content
  // improver — improveResumeContent() extracts them from sourceResumeText, and the FormData it
  // receives (the ExtractedResumeData/FormData naming mismatch, lib/types.ts:4-28) carries no
  // such fields. Plumb corrected /form values through when the mandatory two-phase /form lands.
}

