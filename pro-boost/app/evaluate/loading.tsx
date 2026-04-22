import { CardSkeleton } from "@/components/ui/loading-skeleton"

export default function EvaluateLoading() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl space-y-8 animate-fadeIn">
      <div className="h-10 w-64 bg-muted animate-shimmer rounded-lg" />
      <CardSkeleton />
      <div className="h-12 w-full bg-muted animate-shimmer rounded-lg" />
    </div>
  )
}
