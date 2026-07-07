"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { CreditRecovery } from "@/components/credit-recovery"
import { PricingGrid } from "@/components/pricing-grid"
import { Sparkles, RotateCcw, Shield, Lock, Globe, ReceiptText } from "lucide-react"
import Link from "next/link"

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

					{/* Trust badges — surface what's otherwise buried in the footer */}
					<div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
						<span className="inline-flex items-center gap-1.5">
							<Lock className="h-3.5 w-3.5" aria-hidden="true" />
							Secure payment by Stripe
						</span>
						<Link href="/withdrawal" className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors">
							<Shield className="h-3.5 w-3.5" aria-hidden="true" />
							14-day right of withdrawal
						</Link>
						<span className="inline-flex items-center gap-1.5">
							<Globe className="h-3.5 w-3.5" aria-hidden="true" />
							EU-hosted · GDPR
						</span>
						<Link href="/refund" className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors">
							<ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />
							Refund policy
						</Link>
					</div>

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
