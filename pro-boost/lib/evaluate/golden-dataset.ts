/**
 * Golden Dataset for Resume Evaluation Quality Validation
 *
 * Strata:
 * - Standard English (20): Single-column, ATS-friendly
 * - Multi-column (15): Complex layouts
 * - Non-English (15): PT, ES, FR, DE mixed
 * - Executive (15): CVs, 3+ pages
 * - Edge Cases (10): Sparse resumes, gaps
 *
 * Annotations: overall score, per-criterion scores, hiring decision, rationale, red flags, strengths
 */

import { readFileSync, writeFileSync, existsSync } from "fs"
import { join } from "path"

export interface GoldenCriterionScore {
  id: string
  score: number // 0-10
  rationale: string
}

export interface GoldenDatasetEntry {
  id: string
  stratum: "standard_en" | "multi_column" | "non_english" | "executive" | "edge_case"
  resumeText: string
  language: "pt" | "en" | "es" | "fr" | "de"
  targetRole?: string
  seniority?: "junior" | "mid" | "senior" | "lead"

  // Human expert annotations
  overallScore: number // 0-100
  criteria: GoldenCriterionScore[]
  hiringDecision: "advance" | "review" | "reject"
  rationale: string

  redFlags: string[]
  strengths: string[]
  atsScore: number // 0-100

  // Metadata
  raters: string[] // Rater IDs
  fleissKappa?: number // Inter-rater reliability for this entry
  dateAdded: string
}

export interface QualityMetrics {
  accuracy: {
    rmse: number // Root Mean Square Error vs human scores
    mae: number // Mean Absolute Error
    sampleSize: number
  }
  consistency: {
    icc: number // Intraclass Correlation Coefficient
    stdDev: number // Standard deviation across repeated evals
  }
  precision: {
    f1: number // F1 score for hiring decisions
    precision: number
    recall: number
  }
  fairness: {
    impactRatio: number // Lowest/highest group selection rate
    groupScores: Record<string, number>
  }
  trends: Array<{
    week: string
    accuracy: number
    consistency: number
  }>
}

const DATASET_PATH = join(process.cwd(), "lib", "evaluate", "golden-dataset.json")
const METRICS_PATH = join(process.cwd(), "lib", "evaluate", "quality-metrics.json")

export class GoldenDataset {
  private entries: Map<string, GoldenDatasetEntry> = new Map()

  constructor() {
    this.load()
  }

  load(): void {
    if (existsSync(DATASET_PATH)) {
      try {
        const data = JSON.parse(readFileSync(DATASET_PATH, "utf-8"))
        this.entries = new Map(data.entries.map((e: GoldenDatasetEntry) => [e.id, e]))
      } catch {
        this.entries = new Map()
      }
    }
  }

  save(): void {
    const entries = Array.from(this.entries.values())
    writeFileSync(DATASET_PATH, JSON.stringify(entries, null, 2), "utf-8")
  }

  add(entry: GoldenDatasetEntry): void {
    this.entries.set(entry.id, entry)
    this.save()
  }

  get(id: string): GoldenDatasetEntry | undefined {
    return this.entries.get(id)
  }

  getAll(): GoldenDatasetEntry[] {
    return Array.from(this.entries.values())
  }

  getByStratum(stratum: GoldenDatasetEntry["stratum"]): GoldenDatasetEntry[] {
    return this.getAll().filter((e) => e.stratum === stratum)
  }

  getByLanguage(language: GoldenDatasetEntry["language"]): GoldenDatasetEntry[] {
    return this.getAll().filter((e) => e.language === language)
  }

  getSample(size: number, strata?: GoldenDatasetEntry["stratum"][]): GoldenDatasetEntry[] {
    let pool = this.getAll()
    if (strata) {
      pool = pool.filter((e) => strata.includes(e.stratum))
    }
    // Shuffle and return sample
    return pool.sort(() => Math.random() - 0.5).slice(0, size)
  }

  size(): number {
    return this.entries.size
  }

  getTargetCounts(): Record<string, number> {
    return {
      standard_en: 20,
      multi_column: 15,
      non_english: 15,
      executive: 15,
      edge_case: 10,
    }
  }

  isComplete(): boolean {
    const targets = this.getTargetCounts()
    const current = this.getAll().reduce((acc, e) => {
      acc[e.stratum] = (acc[e.stratum] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    return Object.entries(targets).every(([stratum, target]) => (current[stratum] || 0) >= target)
  }
}

export class QualityMetricsTracker {
  private metrics: QualityMetrics | null = null

  load(): QualityMetrics {
    if (this.metrics) return this.metrics

    const defaultMetrics: QualityMetrics = {
      accuracy: { rmse: 0, mae: 0, sampleSize: 0 },
      consistency: { icc: 0, stdDev: 0 },
      precision: { f1: 0, precision: 0, recall: 0 },
      fairness: { impactRatio: 0, groupScores: {} },
      trends: [],
    }

    if (existsSync(METRICS_PATH)) {
      try {
        this.metrics = JSON.parse(readFileSync(METRICS_PATH, "utf-8"))
        return this.metrics!
      } catch {
        return defaultMetrics
      }
    }

    return defaultMetrics
  }

  save(metrics: QualityMetrics): void {
    this.metrics = metrics
    writeFileSync(METRICS_PATH, JSON.stringify(metrics, null, 2), "utf-8")
  }

  updateAccuracy(rmse: number, mae: number, sampleSize: number): void {
    const metrics = this.load()
    metrics.accuracy = { rmse, mae, sampleSize }
    this.save(metrics)
  }

  addTrend(week: string, accuracy: number, consistency: number): void {
    const metrics = this.load()
    metrics.trends.push({ week, accuracy, consistency })
    // Keep only last 52 weeks
    if (metrics.trends.length > 52) {
      metrics.trends = metrics.trends.slice(-52)
    }
    this.save(metrics)
  }
}

// Singleton instances
export const goldenDataset = new GoldenDataset()
export const qualityMetrics = new QualityMetricsTracker()
