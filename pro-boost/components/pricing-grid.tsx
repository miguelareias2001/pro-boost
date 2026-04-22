"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { CREDIT_PACKS, formatPrice, getPerCreditPrice, type PackId } from "@/lib/pricing"
import { Check, Zap, ArrowRight } from "lucide-react"

/** Emoji icons per pack — kept in sync with CREDIT_PACKS keys */
const PACK_ICONS: Record<PackId, string> = {
	trial: "🎯",
	starter: "🚀",
	standard: "⭐",
	professional: "💎",
}

/** Features included in every pack */
const BASE_FEATURES = ["ATS optimization", "PDF download"] as const

interface PricingGridProps {
	/** Called when a user clicks a pack's CTA button. Receives the pack ID. */
	onSelectPack?: (packId: PackId) => void
	/** Whether to render the "Choose Your Plan" heading above the grid. */
	showTitle?: boolean
}

export function PricingGrid({ onSelectPack, showTitle = true }: PricingGridProps) {
	const packEntries = Object.values(CREDIT_PACKS)

	return (
		<div className="max-w-6xl mx-auto">
			{showTitle && (
				<h2 className="text-2xl font-bold text-center mb-8">Choose Your Plan</h2>
			)}

			<div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
				{packEntries.map((pack) => (
					<PricingCard
						key={pack.id}
						packId={pack.id}
						onSelect={onSelectPack}
					/>
				))}
			</div>
		</div>
	)
}

// ---------------------------------------------------------------------------
// Internal: single pricing card
// ---------------------------------------------------------------------------

interface PricingCardProps {
	packId: PackId
	onSelect?: (packId: PackId) => void
}

function PricingCard({ packId, onSelect }: PricingCardProps) {
	const pack = CREDIT_PACKS[packId]
	const perCredit = getPerCreditPrice(packId)
	const isPopular = packId === "standard"
	const showsSavings = pack.savingsPercent > 0 && !isPopular

	const href = `/checkout?pack=${packId}`

	const handleClick = () => onSelect?.(packId)

	return (
		<Card
			className={`relative cursor-pointer rounded-xl border border-border bg-card p-6
				hover:shadow-lg hover:-translate-y-1 transition-all duration-300
				${isPopular ? "ring-2 ring-primary shadow-lg" : ""}`}
			onClick={handleClick}
		>
			{/* Badge — either "Most Popular" or savings % */}
			{(isPopular || showsSavings) && (
				<div className="absolute -top-3 left-1/2 -translate-x-1/2">
					{isPopular ? (
						<Badge className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-3 py-1">
							<Zap className="h-3 w-3 mr-1" />
							Most Popular
						</Badge>
					) : (
						<Badge
							variant="secondary"
							className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
						>
							Save {pack.savingsPercent}%
						</Badge>
					)}
				</div>
			)}

			<CardHeader className="text-center pb-2">
				<div className="text-3xl mb-2">{PACK_ICONS[packId]}</div>
				<CardTitle className="text-xl">{pack.label}</CardTitle>
				<CardDescription>
					{pack.credits} credit{pack.credits !== 1 ? "s" : ""}
				</CardDescription>
			</CardHeader>

			<CardContent className="space-y-4">
				{/* Price block */}
				<div className="text-center">
					<div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-1">
						{formatPrice(pack.price)}
					</div>
					<div className="text-sm text-gray-500">
						{formatPrice(perCredit)} / credit
					</div>
				</div>

				<Separator />

				{/* Feature list */}
				<div className="space-y-2">
					<FeatureLine text={`${pack.credits} AI resume evaluation${pack.credits !== 1 ? "s" : ""}`} />
					<FeatureLine text={`${pack.credits} improved resume${pack.credits !== 1 ? "s" : ""}`} />
					{BASE_FEATURES.map((feature) => (
						<FeatureLine key={feature} text={feature} />
					))}
				</div>

				{/* CTA */}
				<Button
					asChild
					className={`w-full ${isPopular ? "bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700" : ""}`}
					onClick={(e) => e.stopPropagation()}
				>
					<Link href={href}>
						Get {pack.label}
						<ArrowRight className="h-4 w-4 ml-2" />
					</Link>
				</Button>
			</CardContent>
		</Card>
	)
}

// ---------------------------------------------------------------------------
// Internal: single feature line
// ---------------------------------------------------------------------------

function FeatureLine({ text }: { text: string }) {
	return (
		<div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
			<Check className="h-4 w-4 text-green-500 shrink-0" />
			<span>{text}</span>
		</div>
	)
}
