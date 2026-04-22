import { CardSkeletonGrid } from "@/components/ui/loading-skeleton"

export default function PricingLoading() {
  return (
    <div className="container mx-auto px-4 py-12 space-y-8 animate-fadeIn">
      <div className="h-10 w-48 bg-muted animate-shimmer rounded-lg mx-auto" />
      <div className="h-6 w-72 bg-muted animate-shimmer rounded-lg mx-auto" />
      <CardSkeletonGrid count={4} />
    </div>
  )
}
