"use client"

import { cn } from "@/lib/utils"

interface Criteria {
  name: string
  key: string
  score: number
  weight: number
  feedback: string
}

interface CriteriaAnalysisProps {
  criteria: Criteria[]
}

function formatCriterionName(key: string): string {
  return key
    .split("_")
    .map((word, index) => {
      if (index === 0) return word.charAt(0).toUpperCase() + word.slice(1)
      return word.charAt(0).toUpperCase() + word.slice(1)
    })
    .join(" & ")
}

function getScoreColor(score: number): string {
  if (score >= 8) return "bg-emerald-500"
  if (score >= 6) return "bg-amber-500"
  return "bg-red-500"
}

function getScoreBadgeColor(score: number): string {
  if (score >= 8) return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
  if (score >= 6) return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
  return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
}

export function CriteriaAnalysis({ criteria }: CriteriaAnalysisProps) {
  if (criteria.length === 0) return null

  return (
    <div className="rounded-xl border bg-card p-6 divide-y divide-border">
      {criteria.map((criterion) => (
        <div key={criterion.key} className="py-4 first:pt-0 last:pb-0">
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium text-sm">
              {formatCriterionName(criterion.key)}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {criterion.weight}% weight
              </span>
              <span
                className={cn(
                  "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium",
                  getScoreBadgeColor(criterion.score)
                )}
              >
                {criterion.score}/10
              </span>
            </div>
          </div>

          {/* Score bar */}
          <div className="h-2 rounded-full bg-muted mb-2">
            <div
              className={cn("h-full rounded-full transition-all duration-700 ease-out", getScoreColor(criterion.score))}
              style={{ width: `${criterion.score * 10}%` }}
            />
          </div>

          <p className="text-sm text-muted-foreground mt-1">
            {criterion.feedback}
          </p>
        </div>
      ))}
    </div>
  )
}
