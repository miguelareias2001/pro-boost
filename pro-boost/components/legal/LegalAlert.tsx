import React from "react"
import { AlertTriangle, Info, CheckCircle } from "lucide-react"

type LegalAlertVariant = "info" | "warning" | "important" | "success"

interface LegalAlertProps {
  variant?: LegalAlertVariant
  title?: string
  children: React.ReactNode
}

const alertStyles = {
  info: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200",
  warning: "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 text-yellow-800 dark:text-yellow-200",
  important: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200",
  success: "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-800 dark:text-green-200",
}

const alertIcons = {
  info: Info,
  warning: AlertTriangle,
  important: AlertTriangle,
  success: CheckCircle,
}

export function LegalAlert({ variant = "info", title, children }: LegalAlertProps) {
  const Icon = alertIcons[variant]
  const baseClasses = "rounded-md border p-4 text-sm"

  return (
    <div className={`${baseClasses} ${alertStyles[variant]}`}>
      <div className="flex items-start gap-3">
        {Icon && <Icon className="h-5 w-5 shrink-0 mt-0.5" />}
        <div className="flex-1 space-y-2">
          {title && <p className="font-semibold">{title}</p>}
          <div>{children}</div>
        </div>
      </div>
    </div>
  )
}
