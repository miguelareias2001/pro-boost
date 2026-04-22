"use client"

import { cn } from "@/lib/utils"
import { Check, X } from "lucide-react"

interface KeywordAnalysisProps {
  matchedKeywords?: string[]
  missingKeywords?: string[]
}

export function KeywordAnalysis({
  matchedKeywords = [],
  missingKeywords = [],
}: KeywordAnalysisProps) {
  return (
    <div className="rounded-xl border bg-card p-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Matched */}
        <div>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <Check className="h-4 w-4" />
            Matched Keywords ({matchedKeywords.length})
          </h3>
          {matchedKeywords.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {matchedKeywords.map((keyword, i) => (
                <span
                  key={i}
                  className={cn(
                    "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium",
                    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                  )}
                >
                  <Check className="h-3 w-3" />
                  {keyword}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No keywords matched</p>
          )}
        </div>

        {/* Missing */}
        <div>
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2 text-red-700 dark:text-red-400">
            <X className="h-4 w-4" />
            Missing Keywords ({missingKeywords.length})
          </h3>
          {missingKeywords.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {missingKeywords.map((keyword, i) => (
                <span
                  key={i}
                  className={cn(
                    "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium",
                    "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                  )}
                >
                  <X className="h-3 w-3" />
                  {keyword}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">All keywords present!</p>
          )}
        </div>
      </div>
    </div>
  )
}
