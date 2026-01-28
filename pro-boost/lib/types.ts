import type { LucideIcon } from "lucide-react"

// Shared types for the Pro Boost application
export type DocumentType = "resume" | "business-card" | "email-signature"

export type StyleType = "modern" | "classic" | "creative" | "minimal" | "corporate" | "vibrant"

export interface FormData {
  // Personal information - always required
  fullName: string
  email: string
  phone: string
  address: string
  website: string
  linkedin: string

  // Professional information - for business cards and email signatures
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

export interface DocumentOption {
  id: DocumentType
  title: string
  description: string
  price: number
  icon: LucideIcon // Use proper Lucide icon type instead of any
  features: string[]
  format: "pdf" | "html"
}

export interface ValidationError {
  field: keyof FormData
  message: string
}

export interface APIError {
  error: string
  details?: string
}

export interface PaymentIntentRequest {
  amount: number
  types: DocumentType[]
  styles: StyleType[]
  formData: FormData
  fromEvaluation?: boolean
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
  extractedData?: ExtractedResumeData // AI-extracted structured resume data
  // Raw model output if needed for debugging
  raw?: unknown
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