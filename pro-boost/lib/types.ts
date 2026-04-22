import type { PackId } from "./pricing"

// Shared types for the Pro Boost application
export type DocumentType = "resume"

export type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"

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

export interface GeneratedFile {
  id: string
  type: DocumentType
  style: StyleType
  variation: number
  filename: string
  content: string
  format: "pdf" | "html"
  size: string
}

export interface ValidationError {
  field: keyof FormData
  message: string
}

export interface APIError {
  error: string
  details?: string
}

export interface GenerateDocumentRequest {
  type: DocumentType
  formData: FormData
  style: StyleType
  // variation is no longer needed as we only generate one per style
}

export interface GenerateDocumentResponse {
  content: string
  type: DocumentType
  style: StyleType
  variation: 1 // Always 1 since we only generate one version per style
  attempts?: ResumeWorkflowAttempt[]
  finalEvaluation?: EnhancedEvaluateResumeResponse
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

export interface EvaluateResumeResponseCriterion {
  id: string
  label: string
  // Score from 0 to 10
  score: number
  // Specific, constructive feedback for this criterion
  feedback: string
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
  style: StyleType
  variation: 1
  finalEvaluation: EnhancedEvaluateResumeResponse
  attempts: ResumeWorkflowAttempt[]
  reachedTarget: boolean
  targetScore: number
  maxIterations: number
  winningIteration: number
  error?: string
}

// Legacy response type for backward compatibility
export interface EvaluateResumeResponse {
  overallScore: number // 0 - 100
  criteria: EvaluateResumeResponseCriterion[]
  strengths: string[]
  improvements: string[]
  quickWins: string[]
  atsTips: string[]
  summary: string
  // Raw model output if needed for debugging
  raw?: unknown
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
}

export interface ProfilePhoto {
  base64: string
  width: number
  height: number
  mimeType: string
  confidence: number
  reasons: string[]
}

// =============================================================================
// Credit Pack Payment System Types
// =============================================================================

/** Client request to purchase a credit pack */
export interface CreditPackRequest {
  packId: PackId
  email: string
  fullName: string
}

/** Server request body for creating a Stripe PaymentIntent for a credit pack */
export interface CreditPackPaymentIntentRequest {
  amount: number
  packId: PackId
  email: string
  fullName: string
}

/** API response for credit balance queries */
export interface CreditBalanceResponse {
  total: number
  used: number
  remaining: number
  packId: PackId
}
