"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { CreditRecovery } from "@/components/credit-recovery"
import { PricingGrid } from "@/components/pricing-grid"
import { Sparkles, RotateCcw } from "lucide-react"

export default function PricingPage() {
	const [showRecovery, setShowRecovery] = useState(false)

	return (
		<div className="min-h-screen">
			{/* Header */}
			<section className="animate-fadeIn bg-gradient-to-br from-background via-primary/5 to-background py-20 md:py-24">
				<div className="container mx-auto px-4 text-center">
					<div className="flex justify-center mb-6">
						<span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
							<Sparkles className="h-4 w-4" />
							Resume Credits
						</span>
					</div>
					<h1 className="text-4xl font-bold font-display tracking-tight md:text-5xl">
						Simple, Transparent{" "}
						<span className="bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
							Pricing
						</span>
					</h1>
					<p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
						Each credit gives you a complete AI resume evaluation plus an improved resume generation.
						Choose the pack that fits your job search needs.
					</p>
				</div>
			</section>

			{/* Pricing Grid */}
			<section className="bg-muted/30 py-16 md:py-20">
				<div className="container mx-auto px-4">
					<PricingGrid showTitle={false} />

					{/* Recovery section */}
					<div className="mx-auto mt-8 max-w-md text-center">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setShowRecovery(!showRecovery)}
							className="text-muted-foreground"
						>
							<RotateCcw className="mr-2 h-4 w-4" />
							{showRecovery ? "Hide Recovery" : "Already purchased? Recover your credits"}
						</Button>
						{showRecovery && <div className="mt-4"><CreditRecovery /></div>}
					</div>
				</div>
			</section>
		</div>
	)
}
