import { CardSkeleton } from "@/components/ui/loading-skeleton"

export default function CheckoutLoading() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-5xl animate-fadeIn">
      <div className="h-8 w-48 bg-muted animate-shimmer rounded-lg mb-8" />
      <div className="grid lg:grid-cols-2 gap-8">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  )
}
