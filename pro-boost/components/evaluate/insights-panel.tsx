"use client"

import { ThumbsUp, AlertTriangle, Lightbulb } from "lucide-react"

interface InsightsPanelProps {
  insights?: string[]
  strengths?: string[]
  weaknesses?: string[]
}

interface InsightSectionProps {
  title: string
  icon: React.ReactNode
  items: string[]
  emptyMessage: string
}

function InsightSection({ title, icon, items, emptyMessage }: InsightSectionProps) {
  if (items.length === 0) return null

  return (
    <div className="rounded-lg border bg-card/50 p-4 space-y-2">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        {icon}
        {title}
      </h3>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="text-sm text-muted-foreground pl-6 relative">
            <span className="absolute left-0 top-0">•</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function InsightsPanel({
  insights = [],
  strengths = [],
  weaknesses = [],
}: InsightsPanelProps) {
  const hasContent = strengths.length > 0 || weaknesses.length > 0 || insights.length > 0
  if (!hasContent) return null

  return (
    <div className="space-y-6">
      <InsightSection
        title="Strengths"
        icon={<ThumbsUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
        items={strengths}
        emptyMessage="No specific strengths identified"
      />

      <InsightSection
        title="Weaknesses"
        icon={<AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
        items={weaknesses}
        emptyMessage="No specific weaknesses identified"
      />

      <InsightSection
        title="Insights"
        icon={<Lightbulb className="h-4 w-4 text-blue-600 dark:text-blue-400" />}
        items={insights}
        emptyMessage="No specific insights available"
      />
    </div>
  )
}
