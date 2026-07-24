"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { AiTransparencyNotice } from "@/components/legal/ai-transparency-notice"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ProgressBar } from "@/components/ui/progress-bar"
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
	DialogFooter,
} from "@/components/ui/dialog"
import {
	Download,
	FileText,
	CheckCircle2,
	Loader2,
	Sparkles,
	RefreshCw,
	AlertCircle,
	WandSparkles,
	ArrowLeft,
	XCircle,
	CheckCircle,
	Circle,
	Play,
	Home,
	FileEdit,
	Copy,
} from "lucide-react"
import type { GeneratedFile, GenerateDocumentResponse, ResumeWorkflowAttempt, EnhancedEvaluateResumeResponse } from "@/lib/types"
import { loadEvaluationSummary, type EvaluationSummary } from "@/lib/evaluate/summary"
import type { ImprovedContent } from "@/lib/workflow/content-improver"
import { toast } from "sonner"

type GenerationStage = "ready" | "preparing" | "analyzing" | "drafting" | "refining" | "complete"

const STAGES: { id: GenerationStage; label: string; message: string }[] = [
	{ id: "ready", label: "Ready", message: "Ready to generate your improved resume" },
	{ id: "preparing", label: "Preparing", message: "Preparing your resume data..." },
	{ id: "analyzing", label: "Analyzing", message: "Analyzing evaluation feedback..." },
	{ id: "drafting", label: "Drafting", message: "Drafting improved content..." },
	{ id: "refining", label: "Refining", message: "Refining and polishing..." },
	{ id: "complete", label: "Complete", message: "Generation complete!" },
]

function getStageForProgress(progress: number): GenerationStage {
	if (progress === 0) return "preparing"
	if (progress <= 15) return "preparing"
	if (progress <= 35) return "analyzing"
	if (progress <= 70) return "drafting"
	if (progress < 100) return "refining"
	return "complete"
}

function extractVisibleText(html: string): string {
	return html
		.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
		.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
		.replace(/<\/(p|div|h[1-6]|li|tr|br|hr|blockquote)>/gi, "\n")
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(/<li[^>]*>/gi, "• ")
		.replace(/<\/td>|<\/th>/gi, " | ")
		.replace(/<\/tr>/gi, "\n")
		.replace(/<[^>]+>/g, "")
		.replace(/&nbsp;/gi, " ")
		.replace(/&amp;/gi, "&")
		.replace(/&lt;/gi, "<")
		.replace(/&gt;/gi, ">")
		.replace(/&quot;/gi, '"')
		.replace(/&#39;/gi, "'")
		.replace(/&apos;/gi, "'")
		.replace(/&#x27;/gi, "'")
		.replace(/&#(\d+);/gi, (_, code) => String.fromCharCode(parseInt(code, 10)))
		.replace(/&#x([0-9a-fA-F]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
		.replace(/[ \t]+/g, " ")
		.replace(/\n[ \t]+/g, "\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim()
}

/**
 * Injects print CSS and A4 page constraints into the AI-generated HTML
 * so the preview matches the PDF renderer's behavior exactly.
 */
function injectPreviewStyles(html: string): string {
	const previewStyles = `
    <style>
      @page { size: A4 portrait; margin: 0; }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        max-width: 794px !important;
        background: #ffffff !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    </style>
  `
	if (html.includes("</head>")) {
		return html.replace("</head>", `${previewStyles}</head>`)
	}
	return `${previewStyles}${html}`
}

function StageIndicator({ stage, currentStage }: { stage: GenerationStage; currentStage: GenerationStage }) {
	const stageIndex = STAGES.findIndex((s) => s.id === stage)
	const currentIndex = STAGES.findIndex((s) => s.id === currentStage)
	const isComplete = stageIndex < currentIndex && stage !== "ready"
	const isCurrent = stage === currentStage && stage !== "ready" && stage !== "complete"

	return (
		<div className="flex flex-col items-center gap-1.5">
			<div
				className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all duration-500 ${
					isComplete
						? "border-emerald-500 bg-emerald-500 text-white"
						: isCurrent
							? "border-primary bg-primary text-primary-foreground scale-110"
							: "border-muted-foreground/30 text-muted-foreground/30"
				}`}
			>
				{isComplete ? (
					<CheckCircle className="h-5 w-5" />
				) : isCurrent ? (
					<Loader2 className="h-4 w-4 animate-spin" />
				) : (
					<Circle className="h-4 w-4" />
				)}
			</div>
			<span
				className={`text-xs font-medium transition-colors duration-300 ${
					isComplete
						? "text-emerald-600 dark:text-emerald-400"
						: isCurrent
							? "text-primary"
							: "text-muted-foreground"
				}`}
			>
				{STAGES[stageIndex].label}
			</span>
		</div>
	)
}

export default function GeneratePage() {
	const router = useRouter()

	const [formData, setFormData] = useState<Record<string, unknown> | null>(null)
	const [improvedContent, setImprovedContent] = useState<ImprovedContent | null>(null)
	const [progress, setProgress] = useState(0)
	const [currentStep, setCurrentStep] = useState("")
	const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([])
	const [isComplete, setIsComplete] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [quotaError, setQuotaError] = useState(false)
	const [workflowAttempts, setWorkflowAttempts] = useState<ResumeWorkflowAttempt[]>([])
	const [finalEvaluation, setFinalEvaluation] = useState<EnhancedEvaluateResumeResponse | null>(null)
	const generationStartedRef = useRef(false)
	const [evaluationContext, setEvaluationContext] = useState<EvaluationSummary | null>(null)
	const [csrfToken, setCsrfToken] = useState<string | null>(null)

	// The rescore came in below the original. Drives the neutral (non-celebratory) variants of
	// the success banner and the before/after card — see spec §5, honest calibration.
	const scoreDropped =
		!!finalEvaluation && !!evaluationContext && finalEvaluation.overallScore < evaluationContext.overallScore

	// New state for redesign
	const [generationStage, setGenerationStage] = useState<GenerationStage>("ready")
	const [isGenerating, setIsGenerating] = useState(false)
	const [cancelledRef] = useState(false)
	const abortControllerRef = useRef<AbortController | null>(null)
	// Why the in-flight request was aborted — "user" (cancel button) vs
	// "timeout" (295s guard). Lets us show the right message on AbortError.
	const abortReasonRef = useRef<"user" | "timeout" | null>(null)
	// Container for the resume preview — measured so the 794px A4 iframe scales
	// to fit on mobile (was hidden entirely below the sm breakpoint).
	const previewContainerRef = useRef<HTMLDivElement | null>(null)
	const [previewFile, setPreviewFile] = useState<GeneratedFile | null>(null)
	const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null)
	const [creditsRemaining, setCreditsRemaining] = useState<number | null>(null)

	const currentStageMessage = STAGES.find((s) => s.id === generationStage)?.message ?? ""

	useEffect(() => {
		// Check if user has credits by fetching balance (cookie sent automatically)
		fetch("/api/credits/balance")
			.then(async (res) => {
				if (!res.ok || res.status === 401) {
					router.push("/evaluate")
					return null
				}
				return res.json()
			})
			.then((data) => {
				if (!data) return
				// Verified: user has valid credits — capture remaining for upsell CTA
				if (typeof data.remaining === "number") setCreditsRemaining(data.remaining)
			})
			.catch(() => {
				router.push("/evaluate")
			})

		// Load saved data
		const savedFormData = localStorage.getItem("formData")

		if (savedFormData) {
			try {
				setFormData(JSON.parse(savedFormData))
			} catch {
				setFormData(null)
			}
		}

		// Improved (and gap-filled) content from the /form review step. When present the
		// server only renders + rescores — the improve step already ran exactly once.
		const savedImproved = localStorage.getItem("improvedContent")
		if (savedImproved) {
			try {
				const stored = JSON.parse(savedImproved) as { content?: unknown }
				if (stored?.content) setImprovedContent(stored.content as ImprovedContent)
			} catch {
				setImprovedContent(null)
			}
		}

		// Load evaluation context
		const evalSummary = loadEvaluationSummary()
		if (evalSummary) {
			setEvaluationContext(evalSummary)
		}

		// Fetch CSRF token for POST requests
		fetch("/api/csrf-token")
			.then((res) => res.json())
			.then((data) => setCsrfToken(data.token))
			.catch(() => {})
	}, [router])

		// Redirect to evaluate if no form data (direct navigation)
		useEffect(() => {
			const timer = setTimeout(() => {
				if (!formData && !isGenerating) {
					router.push("/evaluate")
				}
			}, 1500)
			return () => clearTimeout(timer)
		}, [formData, isGenerating, router])

	// Advance generation stages on a timer while waiting for the API response
	useEffect(() => {
		if (!isGenerating) return
		const timers = [
			setTimeout(() => setGenerationStage("analyzing"), 2000),
			setTimeout(() => setGenerationStage("drafting"), 12000),
			setTimeout(() => setGenerationStage("refining"), 45000),
		]
		return () => timers.forEach(clearTimeout)
	}, [isGenerating])

	const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

	const fetchGeneratedPdf = async (htmlContent: string) => {
		if (!csrfToken) {
			throw new Error("CSRF token is unavailable")
		}

		const response = await fetch("/api/generate-pdf", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"x-csrf-token": csrfToken,
			},
			body: JSON.stringify({ htmlContent }),
		})

		if (!response.ok) {
			let message = "PDF generation failed"
			try {
				const data = (await response.json()) as { error?: string }
				if (data.error) message = data.error
			} catch {
				message = await response.text()
			}
			throw new Error(message)
		}

		return response.blob()
	}

	const startGeneration = useCallback(async () => {
		if (!formData) return

		setError(null)
		setWorkflowAttempts([])
		setFinalEvaluation(null)
		setIsGenerating(true)
		setGenerationStage("preparing")
		setProgress(0)
		setCurrentStep("Generating Resume")

		const controller = new AbortController()
		abortControllerRef.current = controller
		abortReasonRef.current = null

		// Auto-timeout guard. The iterative workflow can chain multiple AI calls
		// near the 300s serverless cap; without this a paid user sits on
		// "Refining…" forever. 295s < 300s server cap so the client aborts first
		// and we can show a retry instead of a silent hang.
		const timeoutId = setTimeout(() => {
			abortReasonRef.current = "timeout"
			controller.abort()
		}, 295_000)

		try {
			const response = await fetch("/api/generate-document", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					...(csrfToken && { "x-csrf-token": csrfToken }),
				},
				body: JSON.stringify({
					type: "resume",
					formData,
					evaluationContext,
					...(improvedContent && { improvedContent }),
				}),
				signal: controller.signal,
			})

			if (response.status === 401) {
				router.push("/evaluate?reason=expired")
				return
			}

			const result = (await response.json()) as GenerateDocumentResponse & { quotaExceeded?: boolean }

			if (result.quotaExceeded || result.error?.includes("quota")) {
				setError(result.error || "API quota exceeded")
				setQuotaError(true)
				setProgress(100)
				return
			}

			if (result.error) {
				throw new Error(result.error)
			}

			if (!result.content || result.content.trim().length === 0) {
				throw new Error("Empty content received from API")
			}

			if (Array.isArray((result as { attempts?: ResumeWorkflowAttempt[] }).attempts)) {
				setWorkflowAttempts((result as { attempts: ResumeWorkflowAttempt[] }).attempts)
			}

			if ((result as { finalEvaluation?: EnhancedEvaluateResumeResponse }).finalEvaluation) {
				const finalEval = (result as { finalEvaluation: EnhancedEvaluateResumeResponse }).finalEvaluation
				setFinalEvaluation(finalEval)
				setCurrentStep("Winning resume selected")

			}

			const file: GeneratedFile = {
				id: "resume",
				type: "resume",
				variation: 1,
				filename: "resume.pdf",
				content: result.content,
				format: "pdf",
				size: `${Math.round(result.content.length / 1024)} KB`,
			}

			setGeneratedFiles((prev) => (prev.some((f) => f.id === file.id) ? prev : [...prev, file]))
			setProgress(100)
			setGenerationStage(getStageForProgress(100))
			await delay(300)
		} catch (err) {
			if (controller.signal.aborted) {
				// Distinguish auto-timeout from an explicit user cancel.
				if (abortReasonRef.current === "timeout") {
					const msg = "Generation is taking longer than expected. Please try again — your credit was not consumed for the failed attempt."
					setError(msg)
					setGenerationStage("ready")
					toast.error("Generation timed out", { description: "Taking longer than expected — retry?" })
				}
				// user-initiated cancel: handleCancelGeneration already reset state
				setIsGenerating(false)
				return
			}
			const errMsg = `Failed to generate resume: ${err instanceof Error ? err.message : "Unknown error"}`
			setError(errMsg)
			toast.error("Generation failed", { description: errMsg })
			setProgress(100)
			setIsGenerating(false)
			return
		} finally {
			clearTimeout(timeoutId)
		}

		if (!controller.signal.aborted) {
			setCurrentStep("Generation complete!")
			setGenerationStage("complete")
			setIsComplete(true)
			toast.success("Resume generated!", { description: "Your improved resume is ready to download." })
		}
		setIsGenerating(false)
	}, [formData, evaluationContext, improvedContent, csrfToken, router])

	useEffect(() => {
		if (formData && csrfToken && !generationStartedRef.current) {
			generationStartedRef.current = true
			startGeneration()
		}
	}, [formData, csrfToken, startGeneration])

	// Scale the A4 preview (794px wide) to fit the dialog on any screen.
	// Math.min(0.55, containerWidth/794) keeps it crisp on desktop and readable
	// on mobile, where the preview was previously hidden entirely.
	useEffect(() => {
		const el = previewContainerRef.current
		if (!el || !previewFile) return

		const update = () => {
			const scale = Math.min(0.55, Math.max(0.2, el.clientWidth / 794))
			el.style.setProperty("--preview-scale", String(scale))
		}
		update()

		const ro = new ResizeObserver(update)
		ro.observe(el)
		return () => ro.disconnect()
	}, [previewFile])

	const handleStartGeneration = () => {
		if (generationStartedRef.current) return
		generationStartedRef.current = true
		startGeneration()
	}

	const handleCancelGeneration = () => {
		abortReasonRef.current = "user"
		if (abortControllerRef.current) {
			abortControllerRef.current.abort()
		}
		setIsGenerating(false)
		setGenerationStage("ready")
		generationStartedRef.current = false
		router.push("/evaluate")
	}

	const copyPlainText = async (file: GeneratedFile) => {
		try {
			const text = extractVisibleText(file.content)
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(text)
				toast.success("Copied", { description: "Resume text copied to clipboard." })
			} else {
				toast.error("Copy failed", { description: "Clipboard not available in this browser." })
			}
		} catch {
			toast.error("Copy failed", { description: "Could not copy resume text." })
		}
	}

	const downloadFile = async (file: GeneratedFile) => {
		if (!file.content || file.content.trim().length === 0) {
			return
		}

		setDownloadingFileId(file.id)
		try {
			const pdfBlob = await fetchGeneratedPdf(file.content)
			const url = URL.createObjectURL(pdfBlob)

			try {
				const link = document.createElement("a")
				link.href = url
				link.download = file.filename
				document.body.appendChild(link)
				link.click()
				link.remove()
			} finally {
				window.setTimeout(() => URL.revokeObjectURL(url), 0)
			}
		} catch (err) {
			setError(
				`Failed to download ${file.filename}: ${err instanceof Error ? err.message : "Unknown error"}`
			)
		} finally {
			setDownloadingFileId(null)
		}
	}

	const isReadyToStart = !!formData && !!csrfToken

	const handleReEvaluate = () => {
		if (generatedFiles.length === 0) return
		const plainText = extractVisibleText(generatedFiles[0].content)
		sessionStorage.setItem("reEvaluateResumeText", plainText)
		router.push("/evaluate?reEvaluate=true")
	}

		const handleEditAndRegenerate = () => {
			if (evaluationContext) {
				sessionStorage.setItem("evaluation_summary", JSON.stringify(evaluationContext))
			}
			router.push("/form")
		}
	return (
		<div className="min-h-screen bg-gradient-to-br from-background via-primary/5 to-background">
			<div className="container mx-auto px-4 py-8 md:py-12 max-w-5xl">
				{/* Back Navigation */}
				<Link href="/evaluate">
					<Button variant="ghost" className="mb-6">
						<ArrowLeft className="mr-2 h-4 w-4" />
						Back to Evaluation
					</Button>
				</Link>

				{/* Page Title */}
				<h1 className="text-3xl font-display font-bold mt-6 mb-2">
					{isComplete ? "Your Improved Resume" : "Generating Your Improved Resume"}
				</h1>
				<p className="text-muted-foreground mb-8">
					{isComplete
						? `${generatedFiles.length} resume${generatedFiles.length !== 1 ? "s" : ""} ready to download`
						: "Our AI is crafting your optimized resume based on evaluation feedback"
					}
				</p>

				{/* AI Transparency Notice */}
				<AiTransparencyNotice variant="banner" className="mb-6" />

				{/* Evaluation Context Card */}
				{evaluationContext && (
					<Card className="mb-6 rounded-xl border bg-card p-6 animate-fadeIn">
						<div className="flex items-start gap-4">
							<div className="bg-primary/10 p-2.5 rounded-full shrink-0">
								<WandSparkles className="h-5 w-5 text-primary" />
							</div>
							<div className="flex-1 min-w-0">
								<h3 className="font-semibold mb-1">Based on your evaluation</h3>
								<div className="flex items-center gap-2 mb-3">
									<span className="text-2xl font-bold text-primary">{evaluationContext.overallScore}</span>
									<span className="text-sm text-muted-foreground">/ 100 overall score</span>
								</div>
								{evaluationContext.topWeaknesses.length > 0 && (
									<div className="space-y-1.5">
										<p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Top improvement areas</p>
										<div className="flex flex-wrap gap-2">
											{evaluationContext.topWeaknesses.slice(0, 3).map((weakness, i) => (
												<Badge key={i} variant="outline" className="text-xs bg-destructive/5 text-destructive border-destructive/20">
													{weakness}
												</Badge>
											))}
											{evaluationContext.missingKeywords.slice(0, 2).map((keyword, i) => (
												<Badge key={`kw-${i}`} variant="outline" className="text-xs bg-warning/5 text-warning border-warning/20">
													+ {keyword}
												</Badge>
											))}
										</div>
									</div>
								)}
							</div>
						</div>
					</Card>
				)}


				{/* Error Card */}
				{error && (
					<Card className="mb-6 rounded-xl border border-destructive/30 bg-destructive/5 animate-scaleIn">
						<CardContent className="pt-6">
							<div className="flex items-center gap-3 text-destructive mb-3">
								<div className="bg-destructive/10 p-2 rounded-full">
									<AlertCircle className="h-5 w-5" />
								</div>
								<div>
									<span className="font-medium">{quotaError ? "API Quota Exceeded" : "Generation Error"}</span>
									<p className="text-sm text-destructive/80 mt-1">{error}</p>
								</div>
							</div>
							<Button onClick={() => window.location.reload()} variant="outline" size="sm">
								<RefreshCw className="h-3 w-3 mr-2" />
								Try Again
							</Button>
						</CardContent>
					</Card>
				)}


				{/* Generation Progress Section */}
				{isGenerating && (
					<Card className="mb-6 rounded-xl border bg-card animate-fadeIn">
						<CardContent className="pt-6 space-y-6">
							{/* Overall Progress Bar */}
							<ProgressBar
								value={progress}
								label={currentStep}
								statusMessage={`${Math.round(progress)}%`}
								variant={progress >= 100 ? "success" : "default"}
							/>

							{/* Stage Indicators */}
							<div className="flex items-center justify-between px-2">
								{STAGES.filter((s) => s.id !== "ready").map((stage, idx, arr) => (
									<div key={stage.id} className="flex items-center">
										<StageIndicator stage={stage.id} currentStage={generationStage} />
										{idx < arr.length - 1 && (
											<div className={`h-0.5 w-8 md:w-16 lg:w-24 mx-1 mt-[-1.25rem] transition-colors duration-500 ${
												STAGES.findIndex((s) => s.id === generationStage) > STAGES.findIndex((s) => s.id === stage.id)
													? "bg-emerald-500"
													: "bg-border"
											}`} />
										)}
									</div>
								))}
							</div>

							{/* Status Message */}
							<div className="text-center">
								<p className="text-sm font-medium animate-fadeIn">{currentStageMessage}</p>
								<p className="text-xs text-muted-foreground mt-1">Usually takes 30–90 seconds</p>
							</div>

							{/* Stats */}
							<div className="grid grid-cols-3 gap-3 text-center">
								<div className="rounded-lg bg-muted/50 p-3">
									<div className="text-xl font-bold text-primary">{generatedFiles.length}</div>
									<div className="text-xs text-muted-foreground">Generated</div>
								</div>
								<div className="rounded-lg bg-muted/50 p-3">
									<div className="text-xl font-bold text-emerald-600">1</div>
									<div className="text-xs text-muted-foreground">Expected</div>
								</div>
								<div className="rounded-lg bg-muted/50 p-3">
									<div className="text-xl font-bold text-primary">{Math.round(progress)}%</div>
									<div className="text-xs text-muted-foreground">Progress</div>
								</div>
							</div>

							{/* Cancel Button */}
							<div className="flex justify-center">
								<Button
									variant="ghost"
									className="text-destructive hover:text-destructive hover:bg-destructive/10"
									onClick={handleCancelGeneration}
								>
									<XCircle className="mr-2 h-4 w-4" />
									Cancel Generation
								</Button>
							</div>
						</CardContent>
					</Card>
				)}

				{/* Success Banner. Says the document is ready — never that it scored better, which is
				    the score card's job. When the rescore dropped, the green tick and the word
				    "Improved" would be a claim the numbers contradict, so both go. */}
				{isComplete && (
					<div className={`mb-6 rounded-xl p-8 text-center animate-scaleIn ${scoreDropped ? "bg-muted/40" : "bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/30 dark:to-green-950/30"}`}>
						{!scoreDropped && (
							<div className="flex justify-center mb-4">
								<div className="bg-emerald-100 dark:bg-emerald-900/50 p-3 rounded-full">
									<CheckCircle2 className="h-10 w-10 text-emerald-600" />
								</div>
							</div>
						)}
						<h2 className={`text-2xl font-display font-bold mb-1 ${scoreDropped ? "text-foreground" : "text-emerald-900 dark:text-emerald-100"}`}>
							{scoreDropped ? "Your Rewritten Resume is Ready" : "Your Improved Resume is Ready!"}
						</h2>
						<p className={`text-sm mt-2 ${scoreDropped ? "text-muted-foreground" : "text-emerald-600 dark:text-emerald-400"}`}>
							{generatedFiles.length} resume{generatedFiles.length !== 1 ? "s" : ""} generated successfully
						</p>
					</div>
				)}

				{/* Before/After Score Card.
				    The card renders on any difference, INCLUDING a drop. A drop is stated in neutral
				    terms — no green, no delta badge, no claim of improvement — because presenting
				    47 → 44 as a "Score Improvement" in green is the one thing this card must never
				    do (spec §5, honest calibration). */}
				{isComplete && finalEvaluation && evaluationContext && finalEvaluation.overallScore !== evaluationContext.overallScore && (() => {
					const before = evaluationContext.overallScore
					const after = finalEvaluation.overallScore
					const improved = after > before
					return (
						<Card className={`mb-6 rounded-xl border animate-fadeIn ${improved ? "bg-gradient-to-br from-emerald-500/5 to-green-500/5 border-emerald-500/20" : "bg-muted/30 border-border"}`}>
							<CardContent className="pt-6">
								<h3 className="text-sm font-semibold text-center text-muted-foreground uppercase tracking-wider mb-4">
									{improved ? "Score Improvement" : "Score Change"}
								</h3>
								<div className="flex items-center justify-center gap-4">
									<div className="text-center">
										<div className="text-4xl font-bold text-muted-foreground">{before}</div>
										<div className="text-xs text-muted-foreground mt-1">Before</div>
									</div>
									<div className="flex flex-col items-center gap-1">
										<div className={`text-2xl ${improved ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>→</div>
										<span className={`text-xs font-bold px-2 py-0.5 rounded-full ${improved ? "text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30" : "text-muted-foreground bg-muted"}`}>
											{improved ? "+" : "−"}{Math.abs(after - before)}
										</span>
									</div>
									<div className="text-center">
										<div className={`text-4xl font-bold ${improved ? "text-emerald-700 dark:text-emerald-400" : "text-foreground"}`}>{after}</div>
										<div className="text-xs text-muted-foreground mt-1">After</div>
									</div>
								</div>
								<p className="text-center text-xs text-muted-foreground mt-4">
									{improved
										? "AI-optimized score · Re-evaluate to confirm final result"
										: "The re-scored resume came out lower than your original. The rewrite keeps only what your resume supports, so a resume without concrete results can score lower once padding is removed. Your original is unchanged — review the gaps in your evaluation report and add real figures."}
								</p>
							</CardContent>
						</Card>
					)
				})()}

				{/* AI Transparency Notice - Delivery Disclosure */}
				<AiTransparencyNotice variant="banner" className="mb-6" />

				{/* Best-effort translation notice — PT/EN output is audited, other languages are not (spec §4) */}
				{generatedFiles.length > 0 &&
					evaluationContext?.detectedLanguage &&
					!["pt", "en"].includes(evaluationContext.detectedLanguage) && (
						<div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
							This resume was written in the job posting&apos;s language on a best-effort basis. Please
							review the wording — especially job titles, certifications and degree names — before
							sending it.
						</div>
					)}

				{/* Generated Files Grid */}
				{generatedFiles.length > 0 && (
					<div className="grid md:grid-cols-2 gap-4 mb-6">
						{generatedFiles.map((file) => (
							<Card key={file.id} className="rounded-xl border bg-card hover:shadow-md transition-shadow">
								<CardContent className="pt-6">
									<div className="flex items-start gap-4">
										<div className="bg-primary/10 p-3 rounded-xl shrink-0">
											<FileText className="h-6 w-6 text-primary" />
										</div>
										<div className="flex-1 min-w-0">
											<h3 className="font-semibold">Improved Resume</h3>
											<p className="text-xs text-muted-foreground mt-0.5">
												AI-generated · PDF · {file.size}
											</p>
										</div>
									</div>
									<div className="flex gap-2 mt-4">
										<Button
											onClick={() => setPreviewFile(file)}
											variant="outline"
											size="sm"
											className="flex flex-1"
										>
											Preview
										</Button>
										<Button
											onClick={() => downloadFile(file)}
											size="sm"
											className="flex-1"
											disabled={downloadingFileId === file.id}
										>
											{downloadingFileId === file.id ? (
												<>
													<Loader2 className="h-3 w-3 mr-2 animate-spin" />
													Downloading…
												</>
											) : (
												<>
													<Download className="h-3 w-3 mr-2" />
													Download PDF
												</>
											)}
										</Button>
										<Button
											onClick={() => copyPlainText(file)}
											variant="outline"
											size="sm"
											className="flex-1"
										>
											<Copy className="h-3 w-3 mr-2" />
											Copy text
										</Button>
									</div>
								</CardContent>
							</Card>
						))}
					</div>
				)}

				{/* What's Next Card */}
				{isComplete && (
					<Card className="rounded-xl border bg-card animate-fadeIn">
						<CardContent className="pt-6">
							<h3 className="font-semibold text-center mb-4">What would you like to do next?</h3>
							{/* Upsell — highest-intent moment. Show when running low on credits. */}
							{creditsRemaining !== null && creditsRemaining < 2 && (
								<div className="mb-4 flex flex-col sm:flex-row items-center justify-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
									<div className="text-center sm:text-left">
										<p className="text-sm font-medium">
											{creditsRemaining === 0 ? "You're out of credits." : `Only ${creditsRemaining} credit left.`}
										</p>
										<p className="text-xs text-muted-foreground">
											Keep your job search moving — get 5 more evaluations for €3.99.
										</p>
									</div>
									<Button asChild className="shrink-0">
										<Link href="/pricing">
											<Sparkles className="h-4 w-4 mr-2" />
											Get 5 credits — €3.99
										</Link>
									</Button>
								</div>
							)}
							<div className="flex flex-col sm:flex-row justify-center gap-3">
								<Button variant="outline" onClick={handleEditAndRegenerate}>
									<FileEdit className="h-4 w-4 mr-2" />
									Edit Data & Regenerate
								</Button>
								<Button variant="outline" onClick={() => router.push("/evaluate")}>
									<RefreshCw className="h-4 w-4 mr-2" />
									New Evaluation
								</Button>
								<Button variant="outline" onClick={handleReEvaluate}>
									<WandSparkles className="h-4 w-4 mr-2" />
									Re-evaluate This Resume
								</Button>
								<Button variant="outline" asChild>
									<Link href="/">
										<Home className="h-4 w-4 mr-2" />
										Back to Home
									</Link>
								</Button>
							</div>
						</CardContent>
					</Card>
				)}

				{/* Preview Modal */}
				<Dialog open={!!previewFile} onOpenChange={(open) => { if (!open) setPreviewFile(null) }}>
					<DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0">
						<DialogHeader className="px-6 pt-6 pb-2">
							<DialogTitle>
								Resume Preview
							</DialogTitle>
							<DialogDescription className="sr-only">
								A preview of your generated resume. Close to return to the download options.
							</DialogDescription>
						</DialogHeader>
						<div
						ref={previewContainerRef}
						className="flex-1 max-w-full px-6 py-2 overflow-auto flex items-start justify-center"
					>
							{previewFile && (
								<div
									className="relative bg-white shadow-lg"
									style={{
										width: "794px",
										height: "1123px",
										transform: "scale(var(--preview-scale, 0.55))",
										transformOrigin: "top center",
									}}
								>
									<iframe
										srcDoc={injectPreviewStyles(previewFile.content)}
										style={{
											width: "794px",
											height: "1123px",
											border: "none",
											borderRadius: "0.5rem",
										}}
										title="Resume Preview"
										sandbox="allow-same-origin"
									/>
								</div>
							)}
						</div>
						<DialogFooter className="px-6 py-4 border-t">
							<Button variant="outline" onClick={() => setPreviewFile(null)}>
								Close
							</Button>
							{previewFile && (
								<Button
									onClick={() => {
										downloadFile(previewFile)
										setPreviewFile(null)
									}}
									disabled={downloadingFileId === previewFile?.id}
								>
									{downloadingFileId === previewFile?.id ? (
										<>
											<Loader2 className="h-4 w-4 mr-2 animate-spin" />
											Preparing…
										</>
									) : (
										<>
											<Download className="h-4 w-4 mr-2" />
											Download PDF
										</>
									)}
								</Button>
							)}
						</DialogFooter>
					</DialogContent>
				</Dialog>
			</div>
		</div>
	)
}
