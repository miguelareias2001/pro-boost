"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ThemeToggle } from "@/components/theme-toggle"
import { CreditBalance } from "@/components/credit-balance"
import { CREDIT_PACKS, formatPrice, getPerCreditPrice, type PackId } from "@/lib/pricing"
import { Sparkles, Check, Zap, ArrowRight, Target, FileText, RotateCcw } from "lucide-react"
import { useState } from "react"
import { CreditRecovery } from "@/components/credit-recovery"

const packIcons: Record<PackId, string> = {
	trial: "🎯",
	starter: "🚀",
	standard: "⭐",
	professional: "💎",
}

export default function HomePage() {
	const router = useRouter()
	const [showRecovery, setShowRecovery] = useState(false)

	return (
		<div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
			<div className="absolute top-4 right-4 flex items-center gap-3">
				<CreditBalance />
				<ThemeToggle />
			</div>

			<div className="container mx-auto px-4 py-16">
				<div className="text-center mb-16">
					<div className="flex justify-center mb-6">
						<div className="bg-gradient-to-r from-blue-600 to-purple-600 p-3 rounded-full">
							<Sparkles className="h-8 w-8 text-white" />
						</div>
					</div>
					<h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-6">
						AI Resume Optimizer
					</h1>
					<p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto leading-relaxed">
						Get your resume evaluated by AI and receive an optimized version.
						Each credit gives you a complete evaluation plus an improved resume.
					</p>
					<div className="mt-6 flex items-center justify-center gap-3">
						<Button size="lg" onClick={() => router.push("/evaluate")} className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700">
							<Target className="h-5 w-5 mr-2" />
							Evaluate My Resume
						</Button>
					</div>
				</div>

				{/* How it Works */}
				<div className="max-w-4xl mx-auto mb-16">
					<h2 className="text-2xl font-bold text-center mb-8">How It Works</h2>
					<div className="grid md:grid-cols-3 gap-6">
						<Card className="text-center">
							<CardHeader>
								<div className="mx-auto bg-blue-100 dark:bg-blue-900/30 p-3 rounded-full mb-2">
									<span className="text-2xl">1️⃣</span>
								</div>
								<CardTitle className="text-lg">Buy Credits</CardTitle>
							</CardHeader>
							<CardContent>
								<p className="text-sm text-gray-600 dark:text-gray-400">
									Choose a credit pack that fits your needs. Each credit covers a full evaluation and resume generation.
								</p>
							</CardContent>
						</Card>
						<Card className="text-center">
							<CardHeader>
								<div className="mx-auto bg-purple-100 dark:bg-purple-900/30 p-3 rounded-full mb-2">
									<span className="text-2xl">2️⃣</span>
								</div>
								<CardTitle className="text-lg">Get Evaluated</CardTitle>
							</CardHeader>
							<CardContent>
								<p className="text-sm text-gray-600 dark:text-gray-400">
									Upload your resume and get a detailed AI evaluation with scores, feedback, and actionable insights.
								</p>
							</CardContent>
						</Card>
						<Card className="text-center">
							<CardHeader>
								<div className="mx-auto bg-green-100 dark:bg-green-900/30 p-3 rounded-full mb-2">
									<span className="text-2xl">3️⃣</span>
								</div>
								<CardTitle className="text-lg">Download Resume</CardTitle>
							</CardHeader>
							<CardContent>
								<p className="text-sm text-gray-600 dark:text-gray-400">
									Receive an AI-optimized resume that addresses all weaknesses identified in the evaluation.
								</p>
							</CardContent>
						</Card>
					</div>
				</div>

				{/* Pricing Cards */}
				<div className="max-w-6xl mx-auto mb-12">
					<h2 className="text-2xl font-bold text-center mb-8">Choose Your Plan</h2>
					<div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
						{Object.values(CREDIT_PACKS).map((pack) => {
							const isPopular = pack.id === "standard"
							const perCredit = getPerCreditPrice(pack.id)

							return (
								<Card
									key={pack.id}
									className={`relative cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-1 ${
										isPopular
											? "ring-2 ring-blue-500 shadow-lg bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20"
											: "hover:shadow-lg"
									}`}
									onClick={() => router.push(`/checkout?pack=${pack.id}`)}
								>
									{isPopular && (
										<div className="absolute -top-3 left-1/2 -translate-x-1/2">
											<Badge className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-3 py-1">
												<Zap className="h-3 w-3 mr-1" />
												Most Popular
											</Badge>
										</div>
									)}

									{pack.savingsPercent > 0 && !isPopular && (
										<div className="absolute -top-3 left-1/2 -translate-x-1/2">
											<Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
												Save {pack.savingsPercent}%
											</Badge>
										</div>
									)}

									<CardHeader className="text-center pb-2">
										<div className="text-3xl mb-2">{packIcons[pack.id]}</div>
										<CardTitle className="text-xl">{pack.label}</CardTitle>
										<CardDescription>{pack.credits} credit{pack.credits !== 1 ? "s" : ""}</CardDescription>
									</CardHeader>

									<CardContent className="space-y-4">
										<div className="text-center">
											<div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-1">
												{formatPrice(pack.price)}
											</div>
											<div className="text-sm text-gray-500">
												{formatPrice(perCredit)} / credit
											</div>
										</div>

										<div className="space-y-2">
											<div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
												<Check className="h-4 w-4 text-green-500 shrink-0" />
												<span>{pack.credits} AI resume evaluation{pack.credits !== 1 ? "s" : ""}</span>
											</div>
											<div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
												<Check className="h-4 w-4 text-green-500 shrink-0" />
												<span>{pack.credits} improved resume{pack.credits !== 1 ? "s" : ""}</span>
											</div>
											<div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
												<Check className="h-4 w-4 text-green-500 shrink-0" />
												<span>ATS optimization</span>
											</div>
										</div>

										<Button
											className={`w-full ${isPopular ? "bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700" : ""}`}
											onClick={(e) => {
												e.stopPropagation()
												router.push(`/checkout?pack=${pack.id}`)
											}}
										>
											Get {pack.label}
											<ArrowRight className="h-4 w-4 ml-2" />
										</Button>
									</CardContent>
								</Card>
							)
						})}
					</div>
				</div>

				{/* Recovery */}
				<div className="max-w-md mx-auto">
					<div className="text-center mb-4">
						<Button
							variant="ghost"
							onClick={() => setShowRecovery(!showRecovery)}
							className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
						>
							<RotateCcw className="h-4 w-4 mr-2" />
							{showRecovery ? "Hide Recovery" : "Already purchased? Recover your credits"}
						</Button>
					</div>
					{showRecovery && <CreditRecovery />}
				</div>
			</div>
		</div>
	)
}
