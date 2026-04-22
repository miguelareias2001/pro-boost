import { CardSkeleton } from "@/components/ui/loading-skeleton"

export default function GenerateLoading() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-5xl space-y-8 animate-fadeIn">
      <div className="h-10 w-72 bg-muted animate-shimmer rounded-lg" />
      <CardSkeleton />
      <div className="h-32 w-full bg-muted animate-shimmer rounded-lg" />
    </div>
  )
}
