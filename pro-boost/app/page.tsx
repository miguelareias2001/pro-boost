"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { PricingGrid } from "@/components/pricing-grid"
import {
	Accordion,
	AccordionItem,
	AccordionTrigger,
	AccordionContent,
} from "@/components/ui/accordion"
import {
	Sparkles,
	ArrowRight,
	Upload,
	Brain,
	Download,
	RotateCcw,
} from "lucide-react"
import { CreditRecovery } from "@/components/credit-recovery"
import { AiTransparencyNotice } from "@/components/legal/ai-transparency-notice"
import { QuickCheck } from "@/components/quick-check"
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates"
import { CREDIT_PACKS } from "@/lib/pricing"
import { useState } from "react"

const APP_URL = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://pro-boost.app"

// ---------------------------------------------------------------------------
// FAQ data — single source of truth
// ---------------------------------------------------------------------------

const FAQ_ITEMS = [
	{
		question: "How does Pro Boost work?",
		answer:
			`Upload your resume, and our AI analyzes it across ${CRITERIA_COUNT} criteria including ATS compatibility, impact, and skills relevance. You receive detailed scores and an improved version of your resume.`,
	},
	{
		question: "What does one credit include?",
		answer:
			"Each credit gives you one complete evaluation cycle: an AI-powered resume analysis with detailed scoring, plus an improved version of your resume ready to download.",
	},
	{
		question: "Is my data secure?",
		answer:
			"Yes. Your resume is processed securely and not stored permanently. We use industry-standard encryption and follow GDPR guidelines.",
	},
	{
		question: "How long does the evaluation take?",
		answer:
			"Most evaluations complete within 30-60 seconds. The improved resume generation typically takes an additional 30-60 seconds.",
	},
	{
		question: "Can I use Pro Boost for documents other than resumes?",
		answer:
			"Currently, Pro Boost specializes in resume optimization only. This focused approach allows us to provide the highest quality analysis and improvements.",
	},
	{
		question: "What formats are supported?",
		answer:
			"You can paste your resume text directly or upload a PDF file. The improved resume can be downloaded as a formatted PDF.",
	},
] as const

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function HomePage() {
	const [showRecovery, setShowRecovery] = useState(false)

	// JSON-LD structured data. FAQ + Product/Offers, prices bound to CREDIT_PACKS
	// so they can never drift from the real prices. Note: Google removed FAQ
	// rich results for all sites (May 2026), but the schema still helps AI-search
	// crawlers and is harmless.
	const jsonLd = {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "WebSite",
				"name": "Pro Boost",
				"url": APP_URL,
			},
			{
				"@type": "FAQPage",
				mainEntity: FAQ_ITEMS.map((item) => ({
					"@type": "Question",
					name: item.question,
					acceptedAnswer: { "@type": "Answer", text: item.answer },
				})),
			},
			{
				"@type": "Product",
				name: "Pro Boost — AI Resume Evaluation & Improvement",
				description: `AI resume scoring across ${CRITERIA_COUNT} criteria plus an ATS-optimized rewrite. EU-hosted, GDPR-compliant.`,
				offers: Object.values(CREDIT_PACKS).map((pack) => ({
					"@type": "Offer",
					name: `${pack.label} (${pack.credits} credit${pack.credits !== 1 ? "s" : ""})`,
					price: pack.price.toFixed(2),
					priceCurrency: "EUR",
					url: `${APP_URL}/pricing`,
				})),
			},
		],
	}

	return (
		<main className="min-h-screen">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
			/>
			{/* ---------------------------------------------------------------- */}
			{/* Hero Section                                                      */}
			{/* ---------------------------------------------------------------- */}
			<section
				id="hero"
				className="animate-fadeIn bg-gradient-to-br from-background via-primary/5 to-background py-20 md:py-32"
			>
				<div className="container mx-auto px-4 text-center">
					{/* Badge */}
					<span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
						<Sparkles className="h-4 w-4" />
						AI-Powered Resume Optimization
					</span>
					<AiTransparencyNotice variant="badge" className="mt-2" />

					{/* Headline */}
					<h1 className="mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight md:text-6xl font-display">
						Land Your{" "}
						<span className="bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
							Dream Job
						</span>
						<br />
						With a Perfect Resume
					</h1>

					{/* Subheadline */}
					<p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl">
						Get your resume scored across {CRITERIA_COUNT} criteria by AI, then receive an
						improved version ready to submit.
					</p>

					{/* CTA Buttons */}
					<div className="mt-10 flex flex-wrap items-center justify-center gap-4">
						<Button size="lg" asChild>
							<Link href="/evaluate">
								Optimize Your Resume
								<ArrowRight className="ml-2 h-4 w-4" />
							</Link>
						</Button>
						<Button size="lg" variant="outline" asChild>
							<Link href="#quick-check">Try Free Quick-Check</Link>
						</Button>
					</div>

					{/* Trust indicators */}
					<p className="mt-8 flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground">
						<span>✓ No subscription needed</span>
						<span>✓ Results in minutes</span>
						<span>✓ Pay per evaluation</span>
					</p>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* Free Quick-Check (lead magnet — sits above How-It-Works)          */}
			{/* ---------------------------------------------------------------- */}
			<section id="quick-check" className="bg-background py-20 md:py-24">
				<div className="container mx-auto px-4 max-w-2xl">
					<h2 className="text-center text-3xl font-bold font-display md:text-4xl">
						See how your resume scores — free
					</h2>
					<p className="mt-3 text-center text-muted-foreground">
						Instant check, no sign-up, no card. Then decide if you want the full AI report.
					</p>
					<div className="mt-10">
						<QuickCheck />
					</div>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* How It Works                                                      */}
			{/* ---------------------------------------------------------------- */}
			<section id="how-it-works" className="bg-muted/30 py-20 md:py-24">
				<div className="container mx-auto px-4">
					<h2 className="text-center text-3xl font-bold font-display md:text-4xl">
						How It Works
					</h2>
					<p className="mt-3 text-center text-muted-foreground">
						Three simple steps to a better resume
					</p>

					<div className="relative mx-auto mt-12 grid max-w-4xl gap-8 md:grid-cols-3">
						{/* Connecting dashed line (desktop only) */}
						<div className="absolute left-1/3 right-1/3 top-6 hidden border-t-2 border-dashed border-border md:block" />

						{/* Step 1 — Upload */}
						<StepCard
							icon={<Upload className="h-6 w-6" />}
							title="Upload Your Resume"
							description="Paste your resume text or upload a PDF. Add the job description for targeted optimization."
						/>

						{/* Step 2 — AI Analysis */}
						<StepCard
							icon={<Brain className="h-6 w-6" />}
							title="AI Scoring &amp; Analysis"
							description={`Our AI evaluates your resume across ${CRITERIA_COUNT} key criteria with detailed feedback and scores.`}
						/>

						{/* Step 3 — Download */}
						<StepCard
							icon={<Download className="h-6 w-6" />}
							title="Get Your Improved Resume"
							description="Receive an optimized version of your resume with actionable insights to land more interviews."
						/>
					</div>

					{/* Deep-dive link to the high-intent SEO page (otherwise orphaned) */}
					<div className="mt-10 text-center">
						<Link
							href="/resume-scoring"
							className="inline-flex items-center gap-1.5 text-sm font-medium text-purple-600 dark:text-purple-400 hover:underline"
						>
							Want to know exactly how we score? See all {CRITERIA_COUNT} criteria explained
							<ArrowRight className="h-4 w-4" />
						</Link>
					</div>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* Pricing                                                           */}
			{/* ---------------------------------------------------------------- */}
			<section id="pricing" className="bg-muted/30 py-20 md:py-24">
				<div className="container mx-auto px-4">
					<h2 className="text-center text-3xl font-bold font-display md:text-4xl">
						Simple, Transparent Pricing
					</h2>
					<p className="mt-3 text-center text-muted-foreground">
						Pay per evaluation. No subscriptions, no hidden fees.
					</p>

					<div className="mt-12">
						<PricingGrid showTitle={false} />
					</div>

					{/* Credit Recovery — tucked away */}
					<div className="mx-auto mt-8 max-w-md text-center">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setShowRecovery((prev) => !prev)}
							className="text-muted-foreground"
						>
							<RotateCcw className="mr-2 h-4 w-4" />
							{showRecovery ? "Hide recovery" : "Lost your credits?"}
						</Button>
						{showRecovery && (
							<div className="mt-4">
								<CreditRecovery />
							</div>
						)}
					</div>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* FAQ                                                               */}
			{/* ---------------------------------------------------------------- */}
			<section id="faq" className="bg-background py-20">
				<div className="container mx-auto px-4">
					<h2 className="text-center text-3xl font-bold font-display">
						Frequently Asked Questions
					</h2>

					<div className="mx-auto mt-10 max-w-2xl">
						<Accordion type="single" collapsible>
							{FAQ_ITEMS.map((item, index) => (
								<AccordionItem key={index} value={`faq-${index}`}>
									<AccordionTrigger>{item.question}</AccordionTrigger>
									<AccordionContent className="text-muted-foreground">
										{item.answer}
									</AccordionContent>
								</AccordionItem>
							))}
						</Accordion>
					</div>
				</div>
			</section>

			{/* ---------------------------------------------------------------- */}
			{/* Bottom CTA                                                        */}
			{/* ---------------------------------------------------------------- */}
			<section
				id="cta"
				className="bg-gradient-to-r from-primary to-purple-600 py-16"
			>
				<div className="container mx-auto px-4 text-center">
					<h2 className="text-3xl font-bold text-white font-display md:text-4xl">
						Ready to Improve Your Resume?
					</h2>
					<p className="mt-3 text-white/80">
						Start your professional resume optimization today
					</p>
					<div className="mt-8">
						<Button size="lg" variant="secondary" asChild>
							<Link href="/pricing">
								Get Started
								<ArrowRight className="ml-2 h-4 w-4" />
							</Link>
						</Button>
					</div>
				</div>
			</section>
		</main>
	)
}

// ---------------------------------------------------------------------------
// Internal: Step card
// ---------------------------------------------------------------------------

function StepCard({
	icon,
	title,
	description,
}: {
	icon: React.ReactNode
	title: string
	description: string
}) {
	return (
		<div className="space-y-4 p-6 text-center">
			<div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
				{icon}
			</div>
			<h3 className="text-lg font-semibold">{title}</h3>
			<p className="text-sm text-muted-foreground">{description}</p>
		</div>
	)
}
