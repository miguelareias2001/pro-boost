"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CreditRecovery } from "@/components/credit-recovery"
import {
	Loader2,
	Sparkles,
	AlertCircle,
	RefreshCw,
	WandSparkles,
	ArrowRight,
} from "lucide-react"
import { RadarChart } from "@/components/evaluate/RadarChart"
import { ResumeInput } from "@/components/evaluate/resume-input"
import { TargetingForm } from "@/components/evaluate/targeting-form"
import { EvaluationProgress } from "@/components/evaluate/evaluation-progress"
import { ResultsOverview } from "@/components/evaluate/results-overview"
import { CriteriaAnalysis } from "@/components/evaluate/criteria-analysis"
import { KeywordAnalysis } from "@/components/evaluate/keyword-analysis"
import { ImprovementRoadmap } from "@/components/evaluate/improvement-roadmap"
import { InsightsPanel } from "@/components/evaluate/insights-panel"
import { EvaluateConfirmDialog } from "@/components/evaluate/evaluate-confirm-dialog"
import { createEvaluationSummary, saveEvaluationSummary } from "@/lib/evaluate/summary"
import { CRITERIA_WEIGHTS } from "@/lib/workflow/shared-templates"
import { toast } from "sonner"
import { AiTransparencyNotice } from "@/components/legal/ai-transparency-notice"
import type { EnhancedEvaluateResumeResponse, CreditBalanceData } from "@/lib/types"

type EvalResponse = EnhancedEvaluateResumeResponse

function EvaluatePageContent() {
	const router = useRouter()
	const searchParams = useSearchParams()

	const [balance, setBalance] = useState<CreditBalanceData | null>(null)
	const [balanceLoading, setBalanceLoading] = useState(true)
	const [showRecovery, setShowRecovery] = useState(false)

	const [resumeText, setResumeText] = useState("")
	const [jobDescription, setJobDescription] = useState("")
	const [targetRole, setTargetRole] = useState("")
	const [seniority, setSeniority] = useState("")
	const [selectedFile, setSelectedFile] = useState<File | null>(null)

	const [loading, setLoading] = useState(false)
	const [result, setResult] = useState<EvalResponse | null>(null)
	const [evaluationError, setEvaluationError] = useState<string | null>(null)
	const [isEvalQuotaError, setIsEvalQuotaError] = useState(false)
	const [errorCategory, setErrorCategory] = useState<string | null>(null)
	const [errorRefId, setErrorRefId] = useState<string | null>(null)
	const [csrfToken, setCsrfToken] = useState<string | null>(null)
	const [forcePasteTab, setForcePasteTab] = useState(0)
	const [confirmOpen, setConfirmOpen] = useState(false)

	const clearErrorState = () => {
		setEvaluationError(null)
		setIsEvalQuotaError(false)
		setErrorCategory(null)
		setErrorRefId(null)
	}

	// Fetch balance and CSRF token on mount
	useEffect(() => {
		if (searchParams.get("reason") === "expired") {
			setBalance(null)
			setBalanceLoading(false)
			setShowRecovery(true)
			return
		}

		// Handle re-evaluate param — pre-populate from sessionStorage
		if (searchParams.get("reEvaluate") === "true") {
			const reEvalText = sessionStorage.getItem("reEvaluateResumeText")
			if (reEvalText) {
				setResumeText(reEvalText)
				sessionStorage.removeItem("reEvaluateResumeText")
			}
		}

		fetch("/api/credits/balance")
			.then(async (res) => {
				if (!res.ok) {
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

		fetch("/api/csrf-token")
			.then((res) => res.json())
			.then((data) => setCsrfToken(data.token))
			.catch(() => {})
	}, [])

	const performEvaluation = async () => {
		setLoading(true)
		clearErrorState()

		const formData = new FormData()

		// If a file was selected via upload mode, send it; otherwise send text
		if (selectedFile) {
			formData.append("resumeFile", selectedFile)
		} else {
			formData.append("resumeText", resumeText)
		}
		formData.append("jobDescription", jobDescription)
		formData.append("targetRole", targetRole)
		if (seniority) formData.append("seniority", seniority)
		// Withdrawal-right consent (Art. 16(m) DPRCR) — captured in the pre-consume
		// dialog. Server refuses to consume a credit without it + logs the audit.
		formData.append("withdrawalConsent", "true")
		formData.append("withdrawalConsentTs", String(Date.now()))

		const controller = new AbortController()
		const timeoutId = setTimeout(() => controller.abort(), 310_000)

		try {
			const res = await fetch("/api/evaluate-resume", {
				method: "POST",
				headers: {
					...(csrfToken && { "x-csrf-token": csrfToken }),
				},
				body: formData,
				signal: controller.signal,
			})

			const data = await res.json()

			// Handle expired/invalid JWT — show recovery UI
			if (res.status === 401) {
				setBalance(null)
				const msg = "Your credit session has expired. Please recover your credits below."
				setEvaluationError(msg)
				// Clear any stale category/ref from a PRIOR error so a leftover
				// "ocr"/"auth" chip and its CTA don't linger next to this message.
				setErrorCategory(null)
				setErrorRefId(null)
				toast.error("Evaluation failed", { description: msg })
				setResult(null)
				return
			}

				if (!res.ok || data.error) {
				const errorMessage = typeof data.error === "string"
					? data.error
					: data.error?.message || "Failed to evaluate resume"

				// Capture category and ref from server response
				const category = data.category || null
				const refId = data.internalId ? data.internalId.slice(0, 8) : null
				setErrorCategory(category)
				setErrorRefId(refId)

				// Category-based contextual messages
				const CATEGORY_MESSAGES: Record<string, string> = {
					ai_service: "The AI evaluation service encountered an error. This is usually temporary.",
					timeout: "The evaluation took too long. The AI service may be under heavy load.",
					ocr: "Could not read text from your PDF. The file may be image-based or scanned.",
					auth: "Your credit session has expired. Please recover your credits.",
					payment: "There was a payment or credit issue. Please check your credit balance.",
					validation: "Missing or invalid input. Please check your resume content and try again.",
					configuration: "We're experiencing a service issue. Our team has been notified — please contact support if it persists.",
				}

				// Only treat TRUE provider overload as retryable: HTTP 429/503/529, or an
				// explicit "overloaded"/"quota" message. DO NOT substring-match on words like
				// "unavailable"/"limit" — those appear in permanent config/validation errors
				// too, and telling the user to "try again in a few moments" for an error
				// retries can never fix is misleading and unacceptable for a paying customer.
				const isTrueOverload = res.status === 429 || res.status === 503 || res.status === 529 ||
					errorMessage.toLowerCase().includes("overloaded") ||
					errorMessage.toLowerCase().includes("quota")

				// Configuration errors are permanent — never offer "try again" framing.
				const isPermanent = category === "configuration" || category === "validation"

				if (isTrueOverload && !isPermanent) {
					const overloadMsg = "The AI service is currently unavailable due to high demand. Please try again in a few moments."
					setEvaluationError(overloadMsg)
					setIsEvalQuotaError(true)
					toast.error("Evaluation failed", { description: overloadMsg })
				} else if (category && CATEGORY_MESSAGES[category]) {
					setEvaluationError(CATEGORY_MESSAGES[category])
					toast.error("Evaluation failed", { description: CATEGORY_MESSAGES[category] })
				} else {
					setEvaluationError(errorMessage)
					toast.error("Evaluation failed", { description: errorMessage })
				}
				setResult(null)
				return
			}

			setEvaluationError(null)
			setIsEvalQuotaError(false)
			setErrorCategory(null)
			setErrorRefId(null)
			setResult(data)

			toast.success("Evaluation complete!", { description: `Your resume has been scored across ${data.criteria.length} criteria.` })

			// Refresh balance — cookie was rotated by the server
			fetch("/api/credits/balance")
				.then(async (res) => {
					if (res.ok) {
						const data = await res.json()
						setBalance(data)
						window.dispatchEvent(new Event("credit:balance-changed"))
					}
				})
				.catch(() => {})

			// Validate extracted data before saving — critical fields must exist
			const REQUIRED_FIELDS = ['fullName', 'email', 'phone', 'address']
			if (data.extractedData) {
				const missing = REQUIRED_FIELDS.filter((f) => !data.extractedData?.[f])
				if (missing.length > 0) {
					console.warn('[evaluate] Extraction missing critical fields', { missing, extractedData: data.extractedData })
					// Still save — generation will handle missing fields gracefully
				}
				localStorage.setItem("formData", JSON.stringify(data.extractedData))
			}

			// Save evaluation summary for generation context
			const summary = createEvaluationSummary(data, {
				targetRole,
				seniority: seniority || undefined,
				jobDescription: jobDescription.trim(),
				sourceResumeText: data.sourceResumeText || resumeText,
			})
			saveEvaluationSummary(summary)
		} catch (err: unknown) {
			if (err instanceof Error && err.name === "AbortError") {
				const msg = "Evaluation timed out — the AI service is under heavy load. Please try again in a moment."
				setEvaluationError(msg)
				toast.error("Evaluation timed out", { description: msg })
			} else {
				const errorMessage = err instanceof Error ? err.message : "An unexpected error occurred"
				setEvaluationError(errorMessage)
				toast.error("Evaluation failed", { description: errorMessage })
			}
			setResult(null)
		} finally {
			clearTimeout(timeoutId)
			setLoading(false)
		}
	}

	const handleGenerateImproved = () => {
		if (!result) return
		// A previous run's improved content must not leak into a fresh evaluation's flow.
		localStorage.removeItem("improvedContent")
		// Mandatory review step: correct the extraction, then fill metric gaps (spec §3).
		router.push("/form")
	}

	const isSubmitDisabled = loading || (!selectedFile && resumeText.trim().length < 50) || !jobDescription.trim() || !balance

	// No token state — show access gate
	if (!balanceLoading && !balance) {
		return (
			<div className="min-h-screen bg-background py-8">
				<div className="container mx-auto px-4 max-w-2xl">
					<div className="text-center mb-12 mt-16">
						<Sparkles className="h-12 w-12 text-purple-600 mx-auto mb-4" />
						<h1 className="text-3xl font-display font-bold mb-4">Evaluate Your Resume</h1>
						<p className="text-muted-foreground text-lg">
							Get a detailed AI-powered evaluation of your resume with actionable feedback.
						</p>
					</div>

					<Card className="mb-6">
						<CardContent className="pt-6 text-center space-y-4">
							<Sparkles className="h-12 w-12 text-muted-foreground mx-auto" />
							<h2 className="text-xl font-semibold">Credits Required</h2>
							<p className="text-muted-foreground">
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
							className="text-muted-foreground"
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
		<div className="min-h-screen bg-background py-8">
			<div className={`container mx-auto px-4 max-w-4xl${result ? " pb-24" : ""}`}>
				{/* Header */}
				<div className="mb-8">
					<h1 className="text-3xl font-display font-bold flex items-center gap-2">
						<Sparkles className="h-7 w-7 text-purple-600" />
						Evaluate Your Resume
					</h1>
					<p className="text-muted-foreground">
						Get a detailed AI-powered score and actionable feedback for your resume.
					</p>
					{balance && (
						<p className="text-sm mt-1">
							<span className="text-blue-600 dark:text-blue-400 font-medium">
								{balance.remaining} credit{balance.remaining !== 1 ? "s" : ""}
							</span>
							<span className="text-muted-foreground"> remaining</span>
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

				{/* Targeting Form — hero position */}
				<div className="mb-6">
					<TargetingForm
						jobDescription={jobDescription}
						onJobDescriptionChange={setJobDescription}
						targetRole={targetRole}
						onTargetRoleChange={setTargetRole}
						seniority={seniority}
						onSeniorityChange={setSeniority}
						disabled={loading}
					/>
				</div>

				{/* Resume Input */}
				<div className="mb-8">
					<ResumeInput value={resumeText} onChange={setResumeText} onFileSelect={setSelectedFile} disabled={loading} forcePasteNonce={forcePasteTab} />
				</div>

				{/* Submit Button */}
				<div className="flex justify-center mb-8">
					<Button
						onClick={() => setConfirmOpen(true)}
						disabled={isSubmitDisabled || (balance !== null && balance.remaining === 0)}
						size="lg"
						className="gap-2 w-full md:w-auto"
					>
						{loading ? (
							<>
								<Loader2 className="h-4 w-4 animate-spin" />
								Evaluating...
							</>
						) : (
							<>
								<Sparkles className="h-4 w-4" />
								Evaluate Resume
							</>
						)}
					</Button>
				</div>

				{/* Evaluation Progress */}
				<EvaluationProgress isActive={loading} />

				{/* Error Display */}
				{evaluationError && (
					<Card className="mb-6 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
						<CardContent className="pt-6">
							<div className="flex items-center gap-2 text-red-700 dark:text-red-300 mb-3">
								<AlertCircle className="h-5 w-5" />
								<span className="font-medium">Evaluation Failed</span>
								{errorCategory && (
									<span className="text-xs px-2 py-0.5 rounded-full bg-red-200 dark:bg-red-800 text-red-800 dark:text-red-200 uppercase tracking-wide">
										{errorCategory.replace("_", " ")}
									</span>
								)}
							</div>
							<p className="text-sm text-red-600 dark:text-red-400 mb-4">{evaluationError}</p>
							{errorRefId && (
								<button
									onClick={() => {
										// navigator.clipboard is undefined on non-secure contexts / older browsers.
										try {
											if (navigator.clipboard?.writeText) {
												navigator.clipboard.writeText(errorRefId)
												toast.success("Reference ID copied")
											} else {
												toast.error("Could not copy reference ID")
											}
										} catch {
											toast.error("Could not copy reference ID")
										}
									}}
									className="text-xs text-red-400 dark:text-red-500 hover:text-red-600 dark:hover:text-red-300 mb-4 flex items-center gap-1 cursor-pointer"
									title="Click to copy reference ID"
								>
									📋 ref: {errorRefId}
								</button>
							)}
							<div className="flex gap-2">
								<Button
									onClick={() => {
										setEvaluationError(null)
										setIsEvalQuotaError(false)
										setErrorCategory(null)
										setErrorRefId(null)
										setConfirmOpen(true)
									}}
									variant="outline"
									size="sm"
								>
									<RefreshCw className="h-3 w-3 mr-2" />
									Try Again
								</Button>
								{errorCategory === "ocr" && (
									<Button onClick={() => {
										clearErrorState()
										setForcePasteTab((n) => n + 1)
									}} variant="ghost" size="sm">
										Paste Text Instead
									</Button>
								)}
								{errorCategory === "auth" && (
									<Button onClick={() => setShowRecovery(true)} variant="ghost" size="sm">
										Recover Credits
									</Button>
								)}
								{isEvalQuotaError && (
									<Button onClick={() => window.location.reload()} variant="ghost" size="sm">
										Start Over
									</Button>
								)}
							</div>
						</CardContent>
					</Card>
				)}

				{/* Results */}
				{result && (
					<div className="space-y-8 animate-fadeIn">
						{/* Score Overview */}
						<ResultsOverview
							overallScore={result.overallScore}
							atsScore={result.atsScore}
							roleAlignment={result.roleAlignment}
							readinessLevel={result.readinessLevel}
						/>

						{/* Keyword gap banner — shown when JD was provided */}
						{jobDescription && result.keywordMatch && (
							<div className={`rounded-xl border p-4 flex items-center gap-4 ${
								result.keywordMatch.missing.length > 0
									? "border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20"
									: "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20"
							}`}>
								<div className="flex-1 min-w-0">
									<p className="text-sm font-semibold">
										{result.keywordMatch.missing.length > 0
											? `${result.keywordMatch.missing.length} keyword${result.keywordMatch.missing.length !== 1 ? "s" : ""} missing from this job description`
											: "All job description keywords present in your resume"}
									</p>
									{result.keywordMatch.missing.length > 0 && (
										<div className="flex flex-wrap gap-1.5 mt-2">
											{result.keywordMatch.missing.slice(0, 5).map((kw, i) => (
												<span key={`${kw}-${i}`} className="text-xs px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 font-medium">
													{kw}
												</span>
											))}
											{result.keywordMatch.missing.length > 5 && (
												<span className="text-xs text-muted-foreground self-center">+{result.keywordMatch.missing.length - 5} more in Keywords tab</span>
											)}
										</div>
									)}
								</div>
								<div className="text-right shrink-0">
									<span className="text-2xl font-bold">
										{result.keywordMatch.matched.length}/{result.keywordMatch.matched.length + result.keywordMatch.missing.length}
									</span>
									<p className="text-xs text-muted-foreground">keywords matched</p>
								</div>
							</div>
						)}

						{/* Radar Chart */}
						<RadarChart response={result} />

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
											Your resume scored{" "}
											<span className="font-bold text-foreground">{result.overallScore}/100</span>.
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

						{/* Tabbed Analysis */}
						<Tabs defaultValue="criteria">
							<TabsList className="grid grid-cols-2 md:grid-cols-4 w-full">
								<TabsTrigger value="criteria">
									Criteria ({result.criteria.length})
								</TabsTrigger>
								<TabsTrigger value="roadmap">
									Roadmap ({result.improvementRoadmap.length})
								</TabsTrigger>
								<TabsTrigger value="keywords">
									Keywords ({result.keywordMatch.matched.length + result.keywordMatch.missing.length})
								</TabsTrigger>
								<TabsTrigger value="insights">
									Insights
								</TabsTrigger>
							</TabsList>

							<TabsContent value="criteria" className="mt-4">
								<CriteriaAnalysis
									criteria={result.criteria.map((c) => ({
										name: c.label,
										key: c.id,
										score: c.score,
										weight: CRITERIA_WEIGHTS[c.id] ?? 10,
										feedback: c.feedback,
									}))}
								/>
							</TabsContent>

							<TabsContent value="roadmap" className="mt-4">
								<ImprovementRoadmap
									items={result.improvementRoadmap.filter((r) => r.impact).map((r) => ({
										priority: r.impact,
										area: r.action,
										suggestion: `Estimated time: ${r.estimatedTime}`,
									}))}
								/>
							</TabsContent>

							<TabsContent value="keywords" className="mt-4">
								<KeywordAnalysis
									matchedKeywords={result.keywordMatch.matched}
									missingKeywords={result.keywordMatch.missing}
								/>
							</TabsContent>

							<TabsContent value="insights" className="mt-4">
								<InsightsPanel
									insights={result.quickWins}
									strengths={result.strengths}
									weaknesses={result.improvements}
								/>
							</TabsContent>
						</Tabs>
					</div>
				)}
			</div>

			{/* Sticky bottom bar — visible when results are shown */}
			{result && (
				<div className="sticky bottom-0 z-40 bg-background/80 backdrop-blur-md border-t border-border py-4">
					<div className="container mx-auto px-4 flex justify-center">
						<Button size="lg" onClick={handleGenerateImproved} className="gap-2">
							<Sparkles className="h-4 w-4" />
							Generate Improved Resume
						</Button>
					</div>
				</div>
			)}

			{/* Pre-consume confirmation + withdrawal-right consent (Art. 16(m) DPRCR) */}
			<EvaluateConfirmDialog
				open={confirmOpen}
				onOpenChange={setConfirmOpen}
				onConfirm={() => {
					setConfirmOpen(false)
					performEvaluation()
				}}
				balance={balance}
				fileName={selectedFile?.name ?? null}
				resumeText={resumeText}
				targetRole={targetRole}
				jobDescription={jobDescription}
			/>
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
