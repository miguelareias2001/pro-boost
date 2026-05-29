"use client"

import { cn } from "@/lib/utils"

interface RoadmapItem {
  priority: "high" | "medium" | "low"
  area: string
  suggestion: string
}

interface ImprovementRoadmapProps {
  items: RoadmapItem[]
}

const PRIORITY_ORDER: Record<RoadmapItem["priority"], number> = {
  high: 0,
  medium: 1,
  low: 2,
}

const PRIORITY_STYLES: Record<RoadmapItem["priority"], string> = {
  high: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  medium: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  low: "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400",
}

function sortedByPriority(items: RoadmapItem[]): RoadmapItem[] {
  return [...items].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  )
}

export function ImprovementRoadmap({ items }: ImprovementRoadmapProps) {
  if (items.length === 0) return null

  const sorted = sortedByPriority(items)

  return (
    <div className="rounded-xl border bg-card p-6 space-y-4">
      {sorted.map((item, index) => (
        <div key={index} className="flex items-start gap-3">
          <span
            className={cn(
              "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium shrink-0 mt-0.5",
              PRIORITY_STYLES[item.priority]
            )}
          >
            {item.priority ? item.priority.charAt(0).toUpperCase() + item.priority.slice(1) : "Unknown"}
          </span>
          <div className="min-w-0">
            <p className="font-medium text-sm">{item.area}</p>
            <p className="text-sm text-muted-foreground mt-0.5">
              {item.suggestion}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
