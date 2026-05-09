"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { AiTransparencyNotice } from "@/components/legal/ai-transparency-notice"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ProgressBar } from "@/components/ui/progress-bar"
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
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
} from "lucide-react"
import type { StyleType, GeneratedFile, GenerateDocumentResponse, ResumeWorkflowAttempt, EnhancedEvaluateResumeResponse } from "@/lib/types"
import { loadEvaluationSummary, type EvaluationSummary } from "@/lib/evaluate/summary"
import { toast } from "sonner"

const styles = {
	modern: "Modern",
	classic: "Classic",
	creative: "Creative",
	minimal: "Minimal",
	corporate: "Corporate",
	vibrant: "Vibrant",
} as const

type GenerationStage = "ready" | "preparing" | "analyzing" | "drafting" | "refining" | "complete"

const STAGES: { id: GenerationStage; label: string; message: string }[] = [
	{ id: "ready", label: "Ready", message: "Ready to generate your improved resume" },
	{ id: "preparing", label: "Preparing", message: "Preparing your resume data..." },
	{ id: "analyzing", label: "Analyzing", message: "Analyzing evaluation feedback..." },
	{ id: "drafting", label: "Drafting", message: "Drafting improved content..." },
	{ id: "refining", label: "Refining", message: "Refining and polishing..." },
	{ id: "complete", label: "Complete", message: "Generation complete!" },
]

function getStageForProgress(fileProgress: number, fileIndex: number, totalFiles: number): GenerationStage {
	if (fileIndex === 0 && fileProgress === 0) return "preparing"
	const overallProgress = ((fileIndex + fileProgress / 100) / totalFiles) * 100
	if (overallProgress <= 15) return "preparing"
	if (overallProgress <= 35) return "analyzing"
	if (overallProgress <= 70) return "drafting"
	if (overallProgress < 100) return "refining"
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

	const [selectedStyles, setSelectedStyles] = useState<StyleType[]>([])
	const [formData, setFormData] = useState<Record<string, unknown> | null>(null)
	const [progress, setProgress] = useState(0)
	const [currentStep, setCurrentStep] = useState("")
	const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([])
	const [isComplete, setIsComplete] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [quotaError, setQuotaError] = useState(false)
	const [workflowAttempts, setWorkflowAttempts] = useState<ResumeWorkflowAttempt[]>([])
	const [finalEvaluation, setFinalEvaluation] = useState<EnhancedEvaluateResumeResponse | null>(null)
	const generationStartedRef = useRef(false)
	const isExportingRef = useRef(false)
	const [evaluationContext, setEvaluationContext] = useState<EvaluationSummary | null>(null)
	const [csrfToken, setCsrfToken] = useState<string | null>(null)
	const [isExporting, setIsExporting] = useState(false)

	// New state for redesign
	const [generationStage, setGenerationStage] = useState<GenerationStage>("ready")
	const [isGenerating, setIsGenerating] = useState(false)
	const [cancelledRef] = useState(false)
	const abortControllerRef = useRef<AbortController | null>(null)
	const [previewFile, setPreviewFile] = useState<GeneratedFile | null>(null)
	const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null)
	const [scoreImprovement, setScoreImprovement] = useState<number | null>(null)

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
				// Verified: user has valid credits
			})
			.catch(() => {
				router.push("/evaluate")
			})

		// Load saved data
		const savedStyles = localStorage.getItem("selectedStyles")
		const savedFormData = localStorage.getItem("formData")

		if (savedStyles) {
			try {
				setSelectedStyles(JSON.parse(savedStyles))
			} catch {
				setSelectedStyles(["modern"])
			}
		} else {
			setSelectedStyles(["modern"])
		}

		if (savedFormData) {
			try {
				setFormData(JSON.parse(savedFormData))
			} catch {
				setFormData(null)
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

		const totalFiles = selectedStyles.length
		let completedFiles = 0
		setError(null)
		setWorkflowAttempts([])
		setFinalEvaluation(null)
		setIsGenerating(true)
		setGenerationStage("preparing")

		const controller = new AbortController()
		abortControllerRef.current = controller

		for (let i = 0; i < selectedStyles.length; i++) {
			if (controller.signal.aborted) break

			const style = selectedStyles[i]
			setCurrentStep(`Generating Resume — ${styles[style]}`)

			// Update stage based on progress
			const stageForThisFile = getStageForProgress((completedFiles / totalFiles) * 100, completedFiles, totalFiles)
			if (stageForThisFile !== generationStage) {
				setGenerationStage(stageForThisFile)
			}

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
						style,
						evaluationContext,
					}),
					signal: controller.signal,
				})

				// Handle expired/invalid JWT — redirect to evaluate with message
				if (response.status === 401) {
					router.push("/evaluate?reason=expired")
					return
				}

				const result = (await response.json()) as GenerateDocumentResponse & { quotaExceeded?: boolean }

				if (result.quotaExceeded || result.error?.includes("quota")) {
					setError(result.error || "API quota exceeded")
					setQuotaError(true)
					completedFiles++
					setProgress((completedFiles / totalFiles) * 100)
					continue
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

					if (evaluationContext && evaluationContext.overallScore > 0) {
						const improvement = finalEval.overallScore - evaluationContext.overallScore
						if (improvement > 0) {
							setScoreImprovement(improvement)
						}
					}
				}

				const file: GeneratedFile = {
					id: `resume-${style}`,
					type: "resume",
					style,
					variation: 1,
					filename: `resume-${style}.pdf`,
					content: result.content,
					format: "pdf",
					size: `${Math.round(result.content.length / 1024)} KB`,
				}

				setGeneratedFiles((prev) =>
					prev.some((f) => f.id === file.id) ? prev : [...prev, file]
				)
				completedFiles++
				const newProgress = (completedFiles / totalFiles) * 100
				setProgress(newProgress)

				// Update generation stage based on progress
				const nextStage = getStageForProgress(newProgress, completedFiles, totalFiles)
				setGenerationStage(nextStage)

				await delay(500)
			} catch (err) {
				if (controller.signal.aborted) break
				const errMsg = `Failed to generate resume — ${styles[style]}: ${err instanceof Error ? err.message : "Unknown error"}`
				setError(errMsg)
				toast.error("Generation failed", { description: errMsg })
				completedFiles++
				setProgress((completedFiles / totalFiles) * 100)
			}
		}

		if (!controller.signal.aborted) {
			setCurrentStep("Generation complete!")
			setGenerationStage("complete")
			setIsComplete(true)
			toast.success("Resume generated!", { description: "Your improved resume is ready to download." })
		}
		setIsGenerating(false)
	}, [selectedStyles, formData, evaluationContext, csrfToken, router])

	useEffect(() => {
		if (selectedStyles.length > 0 && formData && csrfToken && !generationStartedRef.current) {
			// Don't auto-start — wait for user to click "Start Generation"
		}
	}, [selectedStyles, formData, csrfToken])

	const handleStartGeneration = () => {
		if (generationStartedRef.current) return
		generationStartedRef.current = true
		startGeneration()
	}

	const handleCancelGeneration = () => {
		if (abortControllerRef.current) {
			abortControllerRef.current.abort()
		}
		setIsGenerating(false)
		setGenerationStage("ready")
		generationStartedRef.current = false
		router.push("/evaluate")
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

	const downloadAll = async () => {
		if (isExportingRef.current) return

		isExportingRef.current = true
		setIsExporting(true)

		try {
			for (const file of generatedFiles) {
				setDownloadingFileId(file.id)
				await downloadFile(file)
			}
		} finally {
			isExportingRef.current = false
			setIsExporting(false)
			setDownloadingFileId(null)
		}
	}

	const isReadyToStart = selectedStyles.length > 0 && formData && csrfToken

	const handleReEvaluate = () => {
		if (generatedFiles.length === 0) return
		const plainText = extractVisibleText(generatedFiles[0].content)
		sessionStorage.setItem("reEvaluateResumeText", plainText)
		router.push("/evaluate?reEvaluate=true")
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

				{/* Improvement Loop Card */}
				{workflowAttempts.length > 0 && (
					<Card className="mb-6 rounded-xl border bg-card">
						<CardHeader className="pb-3">
							<CardTitle className="flex items-center gap-2 text-base">
								<Sparkles className="h-5 w-5 text-primary" />
								Improvement Loop
							</CardTitle>
						</CardHeader>
						<CardContent className="space-y-3">
							{workflowAttempts.map((attempt) => (
								<div key={attempt.iteration} className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
									<div>
										<div className="text-sm font-medium">Iteration {attempt.iteration}</div>
										<div className="text-xs text-muted-foreground">{attempt.summary}</div>
									</div>
									<Badge variant="outline" className="font-mono">{attempt.score}/100</Badge>
								</div>
							))}
							{finalEvaluation && (
								<div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-4">
									<div className="flex items-center justify-between gap-3">
										<div>
											<div className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">Final Score</div>
											<div className="text-xs text-emerald-700 dark:text-emerald-300">Winning resume selected</div>
										</div>
										<Badge className="bg-emerald-600 text-white font-mono">{finalEvaluation.overallScore}/100</Badge>
									</div>
								</div>
							)}
						</CardContent>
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

				{/* Ready to Start Card */}
				{generationStage === "ready" && !error && (
					<Card className="mb-6 rounded-xl border bg-card animate-scaleIn">
						<CardContent className="pt-6 pb-6">
							<div className="text-center space-y-4">
								<div className="flex justify-center">
									<div className="bg-primary/10 p-4 rounded-full">
										<Sparkles className="h-8 w-8 text-primary" />
									</div>
								</div>
								<div>
									<h3 className="text-lg font-semibold mb-1">Ready to generate?</h3>
									<p className="text-sm text-muted-foreground">
										{selectedStyles.length} resume{selectedStyles.length !== 1 ? "s" : ""} will be generated in {selectedStyles.map((s) => styles[s]).join(", ")} style{selectedStyles.length !== 1 ? "s" : ""}.
									</p>
								</div>
								<p className="text-xs text-muted-foreground">Usually takes 30–90 seconds</p>
								<Button
									onClick={handleStartGeneration}
									disabled={!isReadyToStart}
									size="lg"
									className="mt-2"
								>
									<Play className="mr-2 h-4 w-4" />
									Start Generation
								</Button>
							</div>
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
									<div className="text-xl font-bold text-emerald-600">{selectedStyles.length}</div>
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

				{/* Success Banner */}
				{isComplete && (
					<div className="mb-6 rounded-xl bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/30 dark:to-green-950/30 p-8 text-center animate-scaleIn">
						<div className="flex justify-center mb-4">
							<div className="bg-emerald-100 dark:bg-emerald-900/50 p-3 rounded-full">
								<CheckCircle2 className="h-10 w-10 text-emerald-600" />
							</div>
						</div>
						<h2 className="text-2xl font-display font-bold text-emerald-900 dark:text-emerald-100 mb-1">
							Your Improved Resume is Ready!
						</h2>
						{scoreImprovement !== null && (
							<p className="text-emerald-700 dark:text-emerald-300 font-medium animate-fadeIn">
								+{scoreImprovement} points improvement
							</p>
						)}
						<p className="text-sm text-emerald-600 dark:text-emerald-400 mt-2">
							{generatedFiles.length} resume{generatedFiles.length !== 1 ? "s" : ""} generated successfully
						</p>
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
											<h3 className="font-semibold">{styles[file.style]} Resume</h3>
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
											className="flex-1"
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
							<div className="flex flex-col sm:flex-row justify-center gap-3">
								<Button
									onClick={downloadAll}
									disabled={isExporting}
									variant="outline"
								>
									<Download className="h-4 w-4 mr-2" />
									{isExporting ? "Exporting…" : "Download All"}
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
								Resume Preview — {previewFile ? styles[previewFile.style] : ""}
							</DialogTitle>
						</DialogHeader>
						<div className="flex-1 px-6 py-2 overflow-hidden flex items-start justify-center">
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
										title={`Preview — ${styles[previewFile.style]}`}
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
