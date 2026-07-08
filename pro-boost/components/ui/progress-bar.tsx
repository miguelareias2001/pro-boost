"use client"

import { cn } from "@/lib/utils"

interface ProgressBarProps {
  value: number
  label?: string
  statusMessage?: string
  className?: string
  variant?: "default" | "success" | "warning"
  animated?: boolean
}

const VARIANT_CLASSES = {
  default: "bg-primary",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
} as const

export function ProgressBar({
  value,
  label,
  statusMessage,
  className,
  variant = "default",
  animated = true,
}: ProgressBarProps) {
  const clampedValue = Math.min(100, Math.max(0, value))

  return (
    <div className={cn("w-full space-y-2", className)}>
      {(label || statusMessage) && (
        <div className="flex justify-between items-center text-sm">
          {label && <span className="font-medium text-foreground">{label}</span>}
          {statusMessage && (
            <span className="text-muted-foreground animate-fadeIn">{statusMessage}</span>
          )}
        </div>
      )}
      <div
        className="h-2 w-full rounded-full bg-muted overflow-hidden"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clampedValue)}
        aria-label={label ?? "Progress"}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500 ease-out",
            VARIANT_CLASSES[variant],
            animated && "animate-shimmer bg-[length:200%_100%]"
          )}
          style={{ width: `${clampedValue}%` }}
        />
      </div>
    </div>
  )
}
