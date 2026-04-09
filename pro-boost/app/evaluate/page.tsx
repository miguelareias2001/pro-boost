"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ThemeToggle } from "@/components/theme-toggle"
import { CreditBalance } from "@/components/credit-balance"
import { CreditRecovery } from "@/components/credit-recovery"
import { Loader2, Clipboard, Sparkles, FileText, Target, Upload, X, AlertCircle, RefreshCw, WandSparkles, ArrowRight } from "lucide-react"
import { ScoreOverview } from "@/components/evaluate/ScoreOverview"
import { RadarChart } from "@/components/evaluate/RadarChart"
import { createEvaluationSummary, saveEvaluationSummary } from "@/lib/evaluate/summary"
import type { EnhancedEvaluateResumeResponse } from "@/lib/types"

type EvalResponse = EnhancedEvaluateResumeResponse

interface CreditBalanceData {
	total: number
	used: number
	remaining: number
}

function EvaluatePageContent() {
	const router = useRouter()
	const searchParams = useSearchParams()

	const [creditToken, setCreditToken] = useState<string | null>(null)
	const [balance, setBalance] = useState<CreditBalanceData | null>(null)
	const [balanceLoading, setBalanceLoading] = useState(true)
	const [showRecovery, setShowRecovery] = useState(false)

	const [resumeText, setResumeText] = useState("")
	const [resumeFile, setResumeFile] = useState<File | null>(null)
	const [jobDescription, setJobDescription] = useState("")
	const [targetRole, setTargetRole] = useState("")
	const [seniority, setSeniority] = useState<"junior" | "mid" | "senior" | "lead" | "">("")

	const [loading, setLoading] = useState(false)
	const [result, setResult] = useState<EvalResponse | null>(null)
	const [evaluationError, setEvaluationError] = useState<string | null>(null)
	const [isEvalQuotaError, setIsEvalQuotaError] = useState(false)
	const [fileError, setFileError] = useState<string | null>(null)
	const [csrfToken, setCsrfToken] = useState<string | null>(null)

	// Load credit token and fetch balance on mount
	useEffect(() => {
		// If redirected from /generate due to expired token, show recovery immediately
		if (searchParams.get("reason") === "expired") {
			localStorage.removeItem("creditToken")
			setCreditToken(null)
			setBalance(null)
			setBalanceLoading(false)
			setShowRecovery(true)
			return
		}

		const token = localStorage.getItem("creditToken")
		setCreditToken(token)

		if (!token) {
			setBalanceLoading(false)
			return
		}

		fetch("/api/credits/balance", {
			headers: { Authorization: `Bearer ${token}` },
		})
			.then(async (res) => {
				if (!res.ok) {
					// Token might be invalid/expired
					setCreditToken(null)
					setBalance(null)
					return
				}
				const data = await res.json()
				setBalance(data)
			})
			.catch(() => {
				setBalance(null)
			})
			.finally(() => {
				setBalanceLoading(false)
			})

		// Fetch CSRF token for POST requests
		fetch("/api/csrf-token")
			.then((res) => res.json())
			.then((data) => setCsrfToken(data.token))
			.catch(() => {})
	}, [])

	const updateCreditToken = (newToken: string) => {
		localStorage.setItem("creditToken", newToken)
		setCreditToken(newToken)

		// Refresh balance
		fetch("/api/credits/balance", {
			headers: { Authorization: `Bearer ${newToken}` },
		})
			.then(async (res) => {
				if (res.ok) {
					const data = await res.json()
					setBalance(data)
				}
			})
			.catch(() => {})
	}

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0]
		if (file && file.type === "application/pdf") {
			setResumeFile(file)
			setResumeText("")
			setFileError(null)
		} else {
			setFileError("Please upload a valid PDF file.")
		}
	}

	const performEvaluation = async () => {
		if (!creditToken) return

		setLoading(true)
		setEvaluationError(null)
		setIsEvalQuotaError(false)

		const formData = new FormData()
		if (resumeFile) formData.append("resumeFile", resumeFile)
		else formData.append("resumeText", resumeText)
		formData.append("jobDescription", jobDescription)
		formData.append("targetRole", targetRole)
		if (seniority) formData.append("seniority", seniority)

		try {
			const res = await fetch("/api/evaluate-resume", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${creditToken}`,
					...(csrfToken && { "x-csrf-token": csrfToken }),
				},
				body: formData,
			})

			const data = await res.json()

			// Handle expired/invalid JWT — clear token and show recovery UI
			if (res.status === 401) {
				localStorage.removeItem("creditToken")
				setCreditToken(null)
				setBalance(null)
				setEvaluationError("Your credit session has expired. Please recover your credits below.")
				setResult(null)
				return
			}

			if (!res.ok || data.error) {
				const errorMessage = typeof data.error === "string"
					? data.error
					: data.error?.message || "Failed to evaluate resume"

				// Preserve the credit token from error responses so the user can retry
				// The server returns the original (unconsumed) token on failure
				if (data.creditToken) {
					updateCreditToken(data.creditToken)
				}

				const isQuotaOrOverload = errorMessage.toLowerCase().includes("quota") ||
					errorMessage.toLowerCase().includes("overloaded") ||
					errorMessage.toLowerCase().includes("overload") ||
					errorMessage.toLowerCase().includes("limit") ||
					errorMessage.toLowerCase().includes("unavailable")

				if (isQuotaOrOverload) {
					setEvaluationError("The AI service is currently unavailable due to high demand. Please try again in a few moments.")
					setIsEvalQuotaError(true)
				} else {
					setEvaluationError(errorMessage)
				}
				setResult(null)
				return
			}

			setEvaluationError(null)
			setIsEvalQuotaError(false)
			setResult(data)

			// Update credit token from response (one credit was consumed)
			if (data.creditToken) {
				updateCreditToken(data.creditToken)
			}

			// Save extracted data for the generate page
			if (data.extractedData) {
				localStorage.setItem("formData", JSON.stringify(data.extractedData))
			}

			// Save evaluation summary for generation context
			const summary = createEvaluationSummary(data)
			saveEvaluationSummary(summary)
		} catch (err: unknown) {
			const errorMessage = err instanceof Error ? err.message : "An unexpected error occurred"
			setEvaluationError(errorMessage)
			setResult(null)
		} finally {
			setLoading(false)
		}
	}

	const pasteFromClipboard = async () => {
		try {
			const text = await navigator.clipboard.readText()
			if (text) {
				setResumeText(text)
				setResumeFile(null)
			}
		} catch {
			// Clipboard access denied — ignore silently
		}
	}

	const handleGenerateImproved = () => {
		if (!result) return
		// Save selected styles and navigate to generate
		localStorage.setItem("selectedStyles", JSON.stringify(["modern"]))
		router.push("/generate")
	}

	const isSubmitDisabled = loading || (!resumeFile && resumeText.trim().length < 50) || !creditToken

	// No token state — show access gate
	if (!balanceLoading && !creditToken) {
		return (
			<div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
				<div className="absolute top-4 right-4">
					<ThemeToggle />
				</div>
				<div className="container mx-auto px-4 max-w-2xl">
					<div className="text-center mb-12 mt-16">
						<Sparkles className="h-12 w-12 text-purple-600 mx-auto mb-4" />
						<h1 className="text-3xl font-bold mb-4">Resume Evaluator</h1>
						<p className="text-gray-600 dark:text-gray-400 text-lg">
							Get a detailed AI-powered evaluation of your resume with actionable feedback.
						</p>
					</div>

					<Card className="mb-6">
						<CardContent className="pt-6 text-center space-y-4">
							<FileText className="h-12 w-12 text-gray-400 mx-auto" />
							<h2 className="text-xl font-semibold">Credits Required</h2>
							<p className="text-gray-600 dark:text-gray-400">
								Purchase credits to evaluate your resume and generate improved versions.
							</p>
							<div className="flex flex-col sm:flex-row gap-3 justify-center">
								<Button onClick={() => router.push("/pricing")} size="lg">
									<Sparkles className="h-4 w-4 mr-2" />
									Buy Credits
								</Button>
							</div>
						</CardContent>
					</Card>

					<div className="text-center mb-4">
						<Button
							variant="ghost"
							onClick={() => setShowRecovery(!showRecovery)}
							className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
						>
							Already purchased? Recover your credits
						</Button>
					</div>
					{showRecovery && <CreditRecovery />}
				</div>
			</div>
		)
	}

	return (
		<div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
			<div className="absolute top-4 right-4 flex items-center gap-3">
				<CreditBalance />
				<ThemeToggle />
			</div>

			<div className="container mx-auto px-4 max-w-4xl">
				<div className="mb-8">
					<h1 className="text-3xl font-bold flex items-center gap-2">
						<Sparkles className="h-7 w-7 text-purple-600" />
						Resume Evaluator
					</h1>
					<p className="text-gray-600 dark:text-gray-400">
						Get a detailed AI-powered score and actionable feedback for your resume.
					</p>
					{balance && (
						<p className="text-sm mt-1">
							<span className="text-blue-600 dark:text-blue-400 font-medium">{balance.remaining} credit{balance.remaining !== 1 ? "s" : ""}</span>
							<span className="text-gray-500"> remaining</span>
						</p>
					)}
				</div>

				{/* No credits remaining warning */}
				{balance && balance.remaining === 0 && (
					<Alert className="mb-6 border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20">
						<AlertCircle className="h-4 w-4 text-amber-600" />
						<AlertDescription className="text-amber-700 dark:text-amber-300">
							You have no credits remaining.{" "}
							<Button variant="link" className="px-0 text-amber-700 dark:text-amber-300 underline" onClick={() => router.push("/pricing")}>
								Purchase more credits
							</Button>
						</AlertDescription>
					</Alert>
				)}

				<Card className="mb-6">
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<FileText className="h-5 w-5" /> Your Resume
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="flex gap-2">
							<Button variant="outline" size="sm" onClick={pasteFromClipboard} disabled={!!resumeFile}>
								<Clipboard className="h-4 w-4 mr-2" /> Paste Text
							</Button>
							<Button asChild variant="outline" size="sm" disabled={!!resumeText}>
								<label htmlFor="resume-upload" className="cursor-pointer">
									<Upload className="h-4 w-4 mr-2" /> Upload PDF
									<input id="resume-upload" type="file" className="hidden" accept=".pdf" onChange={handleFileChange} />
								</label>
							</Button>
						</div>

						{resumeFile ? (
							<div className="flex items-center justify-between p-3 border rounded-md bg-gray-100 dark:bg-gray-800">
								<div className="flex items-center gap-2">
									<FileText className="h-5 w-5 text-gray-500" />
									<span className="text-sm font-medium">{resumeFile.name}</span>
								</div>
								<Button variant="ghost" size="sm" onClick={() => setResumeFile(null)}>
									<X className="h-4 w-4" />
								</Button>
							</div>
						) : (
							<Textarea
								value={resumeText}
								onChange={(e) => setResumeText(e.target.value)}
								rows={12}
								placeholder="Paste your resume text here, or upload a PDF above..."
								disabled={!!resumeFile}
							/>
						)}

						{fileError && <p className="text-red-600 text-sm">{fileError}</p>}
					</CardContent>
				</Card>

				<Card className="mb-6">
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<Target className="h-5 w-5" /> Targeting (Optional)
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						<Input
							placeholder="Target role (e.g., Senior Frontend Engineer)"
							value={targetRole}
							onChange={(e) => setTargetRole(e.target.value)}
						/>
						<select
							className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:bg-gray-800 dark:border-gray-700"
							value={seniority}
							onChange={(e) => setSeniority(e.target.value as typeof seniority)}
							aria-label="Select seniority level"
						>
							<option value="">Seniority (optional)</option>
							<option value="junior">Junior</option>
							<option value="mid">Mid</option>
							<option value="senior">Senior</option>
							<option value="lead">Lead</option>
						</select>
						<Textarea
							rows={6}
							placeholder="Paste job description (optional)"
							value={jobDescription}
							onChange={(e) => setJobDescription(e.target.value)}
						/>
					</CardContent>
				</Card>

				<div className="flex justify-end mb-8">
					<Button
						onClick={performEvaluation}
						disabled={isSubmitDisabled || (balance !== null && balance.remaining === 0)}
					>
						{loading ? (
							<>
								<Loader2 className="h-4 w-4 animate-spin mr-2" />
								Evaluating...
							</>
						) : (
							"Evaluate Resume"
						)}
					</Button>
				</div>

				{evaluationError && (
					<Card className="mb-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
						<CardContent className="pt-6">
							<div className="flex items-center gap-2 text-red-700 dark:text-red-300 mb-3">
								<AlertCircle className="h-5 w-5" />
								<span className="font-medium">Evaluation Failed</span>
							</div>
							<p className="text-sm text-red-600 dark:text-red-400 mb-4">{evaluationError}</p>
							<div className="flex gap-2">
								<Button
									onClick={() => {
										setEvaluationError(null)
										setIsEvalQuotaError(false)
										performEvaluation()
									}}
									variant="outline"
									size="sm"
								>
									<RefreshCw className="h-3 w-3 mr-2" />
									Try Again
								</Button>
								{isEvalQuotaError && (
									<Button onClick={() => window.location.reload()} variant="ghost" size="sm">
										Start Over
									</Button>
								)}
							</div>
						</CardContent>
					</Card>
				)}

				{result && (
					<div className="space-y-6">
						{/* CTA Banner */}
						<Card className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border-purple-500/20">
							<CardContent className="p-6">
								<div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
									<div className="flex-1">
										<div className="flex items-center gap-2 mb-2">
											<WandSparkles className="h-5 w-5 text-purple-600" />
											<h3 className="text-lg font-semibold">Generate Improved Resume</h3>
										</div>
										<p className="text-sm text-muted-foreground">
											Your resume scored <span className="font-bold text-foreground">{result.overallScore}/100</span>.
											Let AI generate an optimized version that addresses all the weaknesses identified.
										</p>
									</div>
									<Button onClick={handleGenerateImproved} size="lg" className="shrink-0">
										<WandSparkles className="h-4 w-4 mr-2" />
										Generate Improved Resume
										<ArrowRight className="h-4 w-4 ml-2" />
									</Button>
								</div>
							</CardContent>
						</Card>

						{/* Score Overview */}
						<ScoreOverview response={result} />

						{/* Radar Chart */}
						<RadarChart response={result} />

						{/* Detailed Analysis Tabs */}
						<Card>
							<CardHeader>
								<CardTitle>Detailed Analysis</CardTitle>
							</CardHeader>
							<CardContent>
								<Tabs defaultValue="detailed">
									<TabsList className="grid grid-cols-2 md:grid-cols-4 w-full">
										<TabsTrigger value="detailed">Criteria</TabsTrigger>
										<TabsTrigger value="roadmap">Roadmap</TabsTrigger>
										<TabsTrigger value="keywords">Keywords</TabsTrigger>
										<TabsTrigger value="insights">Insights</TabsTrigger>
									</TabsList>

									<TabsContent value="detailed" className="space-y-4 mt-4">
										{result.criteria.map((criterion) => (
											<Card key={criterion.id}>
												<CardHeader>
													<div className="flex items-center justify-between">
														<CardTitle className="text-base">{criterion.label}</CardTitle>
														<div className="flex items-center gap-2">
															<Badge variant={criterion.priority === "high" ? "destructive" : criterion.priority === "medium" ? "default" : "secondary"}>
																{criterion.priority}
															</Badge>
															<Badge>{criterion.score}/10</Badge>
														</div>
													</div>
												</CardHeader>
												<CardContent className="space-y-4">
													{criterion.subDimensions && criterion.subDimensions.length > 0 && (
														<div className="grid md:grid-cols-2 gap-3">
															{criterion.subDimensions.map((sub) => (
																<div key={sub.id} className="border rounded-lg p-3">
																	<div className="flex items-center justify-between mb-2">
																		<span className="text-sm font-medium">{sub.label}</span>
																		<Badge variant="outline" className="text-xs">{sub.score}/10</Badge>
																	</div>
																	<Progress value={sub.score * 10} className="h-1.5 mb-2" />
																	<p className="text-xs text-muted-foreground">{sub.feedback}</p>
																</div>
															))}
														</div>
													)}
													<div className="bg-muted rounded-lg p-3">
														<p className="text-sm">{criterion.feedback}</p>
													</div>
												</CardContent>
											</Card>
										))}
									</TabsContent>

									<TabsContent value="roadmap" className="space-y-6 mt-4">
										{(["immediate", "short-term", "long-term"] as const).map((phase) => {
											const phaseActions = result.improvementRoadmap.filter((r) => r.phase === phase)
											if (phaseActions.length === 0) return null
											return (
												<div key={phase}>
													<h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
														<Badge variant={phase === "immediate" ? "destructive" : phase === "short-term" ? "default" : "outline"}>
															{phase === "immediate" ? "Immediate" : phase === "short-term" ? "Short-term" : "Long-term"}
														</Badge>
														{phase === "immediate" ? "Actions to take this week" : phase === "short-term" ? "Goals for this month" : "Ongoing improvements"}
													</h3>
													<div className="space-y-2">
														{phaseActions.map((action, i) => (
															<Card key={i}>
																<CardContent className="p-4">
																	<div className="flex items-start justify-between gap-4">
																		<div className="flex-1">
																			<p className="font-medium">{action.action}</p>
																			<p className="text-sm text-muted-foreground mt-1">Estimated time: {action.estimatedTime}</p>
																		</div>
																		<Badge variant={action.impact === "high" ? "destructive" : action.impact === "medium" ? "default" : "secondary"}>
																			{action.impact} impact
																		</Badge>
																	</div>
																</CardContent>
															</Card>
														))}
													</div>
												</div>
											)
										})}
									</TabsContent>

									<TabsContent value="keywords" className="space-y-6 mt-4">
										<div className="grid md:grid-cols-2 gap-6">
											<Card>
												<CardHeader>
													<CardTitle className="text-base text-green-600 dark:text-green-400">
														✓ Matched Keywords ({result.keywordMatch.matched.length})
													</CardTitle>
												</CardHeader>
												<CardContent>
													<div className="flex flex-wrap gap-2">
														{result.keywordMatch.matched.map((keyword, i) => (
															<Badge key={i} variant="outline" className="bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
																{keyword}
															</Badge>
														))}
														{result.keywordMatch.matched.length === 0 && (
															<p className="text-sm text-muted-foreground">No keywords matched</p>
														)}
													</div>
												</CardContent>
											</Card>
											<Card>
												<CardHeader>
													<CardTitle className="text-base text-orange-600 dark:text-orange-400">
														✗ Missing Keywords ({result.keywordMatch.missing.length})
													</CardTitle>
												</CardHeader>
												<CardContent>
													<div className="flex flex-wrap gap-2">
														{result.keywordMatch.missing.map((keyword, i) => (
															<Badge key={i} variant="outline" className="bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20">
																{keyword}
															</Badge>
														))}
														{result.keywordMatch.missing.length === 0 && (
															<p className="text-sm text-muted-foreground">All keywords present!</p>
														)}
													</div>
												</CardContent>
											</Card>
										</div>
									</TabsContent>

									<TabsContent value="insights" className="space-y-6 mt-4">
										<Card>
											<CardHeader>
												<CardTitle className="text-base">Your Competitive Advantages</CardTitle>
											</CardHeader>
											<CardContent>
												<ul className="space-y-2">
													{result.competitiveAdvantage.map((advantage, i) => (
														<li key={i} className="flex items-start gap-2">
															<span className="text-green-500 mt-0.5">✓</span>
															<span className="text-sm">{advantage}</span>
														</li>
													))}
													{result.competitiveAdvantage.length === 0 && (
														<p className="text-sm text-muted-foreground">No specific advantages identified</p>
													)}
												</ul>
											</CardContent>
										</Card>

										{result.redFlags && result.redFlags.length > 0 && (
											<Card className="border-red-500/50">
												<CardHeader>
													<CardTitle className="text-base text-red-600 dark:text-red-400">Critical Issues to Address</CardTitle>
												</CardHeader>
												<CardContent>
													<ul className="space-y-2">
														{result.redFlags.map((flag, i) => (
															<li key={i} className="flex items-start gap-2">
																<span className="text-red-500 mt-0.5">⚠</span>
																<span className="text-sm">{flag}</span>
															</li>
														))}
													</ul>
												</CardContent>
											</Card>
										)}

										<Card>
											<CardHeader>
												<CardTitle className="text-base">Summary</CardTitle>
											</CardHeader>
											<CardContent>
												<p className="text-sm text-muted-foreground">{result.summary}</p>
											</CardContent>
										</Card>

										<div className="grid md:grid-cols-2 gap-6">
											<div>
												<h4 className="font-semibold mb-2">Strengths</h4>
												<ul className="list-disc pl-5 space-y-1 text-sm">
													{result.strengths.map((s, i) => (<li key={i}>{s}</li>))}
												</ul>
											</div>
											<div>
												<h4 className="font-semibold mb-2">Improvements</h4>
												<ul className="list-disc pl-5 space-y-1 text-sm">
													{result.improvements.map((s, i) => (<li key={i}>{s}</li>))}
												</ul>
											</div>
											<div>
												<h4 className="font-semibold mb-2">Quick Wins</h4>
												<ul className="list-disc pl-5 space-y-1 text-sm">
													{result.quickWins.map((s, i) => (<li key={i}>{s}</li>))}
												</ul>
											</div>
											<div>
												<h4 className="font-semibold mb-2">ATS Tips</h4>
												<ul className="list-disc pl-5 space-y-1 text-sm">
													{result.atsTips.map((s, i) => (<li key={i}>{s}</li>))}
												</ul>
											</div>
										</div>
									</TabsContent>
								</Tabs>
							</CardContent>
						</Card>

						{/* Final CTA */}
						<Card className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 border-green-500/20">
							<CardContent className="p-8 text-center">
								<WandSparkles className="h-12 w-12 text-green-600 mx-auto mb-4" />
								<h3 className="text-2xl font-bold mb-2">Get an AI-Optimized Resume</h3>
								<p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
									Based on your evaluation, AI will generate a new resume that addresses all identified issues,
									incorporates missing keywords, fixes red flags, and highlights your competitive advantages.
								</p>
								<Button onClick={handleGenerateImproved} size="lg" className="text-lg px-8">
									<WandSparkles className="h-5 w-5 mr-2" />
									Generate Optimized Resume
									<ArrowRight className="h-5 w-5 ml-2" />
								</Button>
							</CardContent>
						</Card>
					</div>
				)}
			</div>
		</div>
	)
}

export default function EvaluatePage() {
	return (
		<Suspense>
			<EvaluatePageContent />
		</Suspense>
	)
}
