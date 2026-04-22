import { cn } from "@/lib/utils"

interface PageShellProps {
  children: React.ReactNode
  className?: string
  variant?: "default" | "gradient" | "subtle"
}

const VARIANT_CLASSES = {
  default: "bg-background",
  gradient: "bg-gradient-to-br from-background via-primary/5 to-background",
  subtle: "bg-muted/30",
} as const

export function PageShell({ children, className, variant = "default" }: PageShellProps) {
  return (
    <div className={cn(VARIANT_CLASSES[variant], "min-h-[calc(100vh-4rem)]", className)}>
      <div className="container mx-auto px-4 py-8 md:py-12">
        {children}
      </div>
    </div>
  )
}
