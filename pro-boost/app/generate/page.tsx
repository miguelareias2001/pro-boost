"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { ThemeToggle } from "@/components/theme-toggle"
import { CreditBalance } from "@/components/credit-balance"
import {
	Download,
	FileText,
	CheckCircle,
	Loader2,
	Sparkles,
	RefreshCw,
	AlertCircle,
	WandSparkles,
} from "lucide-react"
import type { StyleType, GeneratedFile, GenerateDocumentResponse, ExperienceEntry, EducationEntry } from "@/lib/types"
import { loadEvaluationSummary, type EvaluationSummary } from "@/lib/evaluate/summary"

const styles = {
	modern: "Modern",
	classic: "Classic",
	creative: "Creative",
	minimal: "Minimal",
	corporate: "Corporate",
	vibrant: "Vibrant",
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
	const generationStartedRef = useRef(false)
	const [evaluationContext, setEvaluationContext] = useState<EvaluationSummary | null>(null)
	const [csrfToken, setCsrfToken] = useState<string | null>(null)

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

	const startGeneration = useCallback(async () => {
		if (!formData) return

		const totalFiles = selectedStyles.length
		let completedFiles = 0
		setError(null)

		for (const style of selectedStyles) {
			setCurrentStep(`Generating Resume - ${styles[style]}`)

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
				setProgress((completedFiles / totalFiles) * 100)

				await delay(500)
			} catch (err) {
				setError(
					`Failed to generate resume - ${styles[style]}: ${err instanceof Error ? err.message : "Unknown error"}`
				)
				completedFiles++
				setProgress((completedFiles / totalFiles) * 100)
			}
		}

		setCurrentStep("Generation complete!")
		setIsComplete(true)
	}, [selectedStyles, formData, evaluationContext, csrfToken])

	useEffect(() => {
		if (selectedStyles.length > 0 && formData && csrfToken && !generationStartedRef.current) {
			generationStartedRef.current = true
			startGeneration()
		}
	}, [selectedStyles, formData, csrfToken, startGeneration])

	const generatePDF = async (htmlContent: string, filename: string, style: StyleType) => {
		const { jsPDF } = await import("jspdf")
		const savedFormData = localStorage.getItem("formData")
		const parsedFormData = savedFormData ? JSON.parse(savedFormData) : null

		const pdf = new jsPDF("p", "mm", "a4")
		const pageWidth = pdf.internal.pageSize.getWidth()
		const pageHeight = pdf.internal.pageSize.getHeight()
		const margin = 20
		const maxWidth = pageWidth - margin * 2
		let yPosition = margin

		const themes: Record<StyleType, {
			primary: [number, number, number]
			secondary: [number, number, number]
			text: [number, number, number]
			headingCase: "uppercase" | "title"
			font: "helvetica" | "times"
			headerFill: boolean
		}> = {
			modern: { primary: [59, 130, 246], secondary: [219, 234, 254], text: [17, 24, 39], headingCase: "uppercase", font: "helvetica", headerFill: true },
			classic: { primary: [31, 41, 55], secondary: [229, 231, 235], text: [17, 24, 39], headingCase: "title", font: "times", headerFill: false },
			creative: { primary: [124, 58, 237], secondary: [168, 85, 247], text: [17, 24, 39], headingCase: "uppercase", font: "helvetica", headerFill: true },
			minimal: { primary: [0, 0, 0], secondary: [107, 114, 128], text: [17, 24, 39], headingCase: "uppercase", font: "helvetica", headerFill: false },
			corporate: { primary: [30, 58, 138], secondary: [55, 48, 163], text: [17, 24, 39], headingCase: "uppercase", font: "helvetica", headerFill: true },
			vibrant: { primary: [234, 88, 12], secondary: [220, 38, 38], text: [17, 24, 39], headingCase: "uppercase", font: "helvetica", headerFill: true },
		}

		const theme = themes[style] || themes.modern
		pdf.setFont(theme.font, "normal")
		pdf.setTextColor(theme.text[0], theme.text[1], theme.text[2])

		const addText = (text: string, fontSize: number, isBold: boolean = false, indent: number = 0) => {
			pdf.setFontSize(fontSize)
			pdf.setFont(theme.font, isBold ? "bold" : "normal")
			const lines = pdf.splitTextToSize(text, maxWidth - indent)
			for (const line of lines) {
				if (yPosition > pageHeight - 30) {
					pdf.addPage()
					pdf.setFont(theme.font, "normal")
					pdf.setTextColor(theme.text[0], theme.text[1], theme.text[2])
					yPosition = margin
				}
				pdf.text(line, margin + indent, yPosition)
				yPosition += fontSize * 0.35 + 2
			}
			return yPosition
		}

		if (parsedFormData && filename.includes("resume")) {
			// Header
			if (theme.headerFill) {
				pdf.setFillColor(theme.primary[0], theme.primary[1], theme.primary[2])
				pdf.rect(0, 0, pageWidth, 28, "F")
				pdf.setTextColor(255, 255, 255)
				pdf.setFont(theme.font, "bold")
				pdf.setFontSize(20)
				pdf.text((parsedFormData.fullName || "").toUpperCase(), margin, 18)
				pdf.setFont(theme.font, "normal")
				pdf.setFontSize(11)
				const roleLine = [parsedFormData.jobTitle, parsedFormData.company].filter(Boolean).join(" - ")
				if (roleLine) pdf.text(roleLine, margin, 24)
				pdf.setTextColor(theme.text[0], theme.text[1], theme.text[2])
				yPosition = 36
			} else {
				pdf.setFont(theme.font, "bold")
				pdf.setFontSize(20)
				const nameText = theme.headingCase === "uppercase" ? (parsedFormData.fullName || "").toUpperCase() : (parsedFormData.fullName || "")
				pdf.text(nameText, margin, yPosition)
				yPosition += 6
				pdf.setFont(theme.font, "normal")
				pdf.setFontSize(11)
				const roleLine = [parsedFormData.jobTitle, parsedFormData.company].filter(Boolean).join(" - ")
				if (roleLine) { pdf.text(roleLine, margin, yPosition); yPosition += 6 }
				pdf.setDrawColor(theme.primary[0], theme.primary[1], theme.primary[2])
				pdf.setLineWidth(0.4)
				pdf.line(margin, yPosition, pageWidth - margin, yPosition)
				yPosition += 4
			}

			// Contact
			const contactParts: string[] = []
			if (parsedFormData.email) contactParts.push(parsedFormData.email)
			if (parsedFormData.phone) contactParts.push(parsedFormData.phone)
			if (parsedFormData.address) contactParts.push(parsedFormData.address)
			if (contactParts.length > 0) addText(contactParts.join(" - "), 10)

			yPosition += 8

			// Summary
			if (parsedFormData.professionalSummary) {
				pdf.setTextColor(theme.primary[0], theme.primary[1], theme.primary[2])
				addText(theme.headingCase === "uppercase" ? "PROFESSIONAL SUMMARY" : "Professional Summary", 14, true)
				pdf.setTextColor(theme.text[0], theme.text[1], theme.text[2])
				yPosition += 2
				addText(parsedFormData.professionalSummary, 11)
				yPosition += 6
			}

			// Experience
			if (parsedFormData.experience?.length > 0) {
				pdf.setTextColor(theme.primary[0], theme.primary[1], theme.primary[2])
				addText(theme.headingCase === "uppercase" ? "WORK EXPERIENCE" : "Work Experience", 14, true)
				pdf.setTextColor(theme.text[0], theme.text[1], theme.text[2])
				yPosition += 2
				for (const exp of parsedFormData.experience) {
					if (exp.company) addText(exp.company, 12, true)
					const posParts = [exp.role || exp.position, exp.duration].filter(Boolean)
					if (posParts.length > 0) addText(posParts.join(" - "), 11)
					if (exp.description) {
						yPosition += 1
						for (const line of exp.description.split(/\n/).filter(Boolean)) {
							addText("- " + line.trim(), 10, false, 5)
						}
					}
					yPosition += 4
				}
			}

			// Education
			if (parsedFormData.education?.length > 0) {
				pdf.setTextColor(theme.primary[0], theme.primary[1], theme.primary[2])
				addText(theme.headingCase === "uppercase" ? "EDUCATION" : "Education", 14, true)
				pdf.setTextColor(theme.text[0], theme.text[1], theme.text[2])
				yPosition += 2
				for (const edu of parsedFormData.education) {
					const school = edu.institution || edu.school
					if (school) addText(school, 12, true)
					const eduParts = [edu.degree, edu.year || edu.endDate].filter(Boolean)
					if (eduParts.length > 0) addText(eduParts.join(" - "), 11)
					yPosition += 4
				}
			}

			// Skills
			if (parsedFormData.skills?.length > 0) {
				pdf.setTextColor(theme.primary[0], theme.primary[1], theme.primary[2])
				addText(theme.headingCase === "uppercase" ? "SKILLS" : "Skills", 14, true)
				pdf.setTextColor(theme.text[0], theme.text[1], theme.text[2])
				yPosition += 2
				addText(parsedFormData.skills.join(" - "), 11)
			}
		} else {
			// Fallback: parse HTML content
			const tempDiv = document.createElement("div")
			const parsed = new DOMParser().parseFromString(htmlContent, "text/html")
			tempDiv.innerHTML = parsed.body.innerHTML
			tempDiv.style.position = "absolute"
			tempDiv.style.left = "-9999px"
			document.body.appendChild(tempDiv)
			const textContent = tempDiv.innerText || ""
			for (const line of textContent.split("\n").filter((l) => l.trim())) {
				if (yPosition > pageHeight - 30) { pdf.addPage(); yPosition = margin }
				const isHeader = line.length < 50 && !line.includes(".")
				pdf.setFontSize(isHeader ? 14 : 11)
				pdf.setFont(theme.font, isHeader ? "bold" : "normal")
				pdf.text(line, margin, yPosition)
				yPosition += (isHeader ? 14 : 11) * 0.35 + 2
				if (isHeader) yPosition += 4
			}
			document.body.removeChild(tempDiv)
		}

		return pdf
	}

	const downloadFile = async (file: GeneratedFile) => {
		if (!file.content || file.content.trim().length === 0) {
			return
		}

		const pdf = await generatePDF(file.content, file.filename, file.style)
		const pdfBlob = pdf.output("blob")
		const url = URL.createObjectURL(pdfBlob)
		const link = document.createElement("a")
		link.href = url
		link.download = file.filename
		document.body.appendChild(link)
		link.click()
		document.body.removeChild(link)
		URL.revokeObjectURL(url)
	}

	const downloadAll = () => {
		generatedFiles.forEach((file, index) => {
			setTimeout(() => downloadFile(file), index * 1000)
		})
	}

	const previewFile = (file: GeneratedFile) => {
		if (!file.content) return
		const newWindow = window.open("", "_blank")
		if (newWindow) {
			const escaped = file.content.replace(/&/g, "&amp;").replace(/'/g, "&#39;")
			newWindow.document.write(
				"<!DOCTYPE html><html><head><meta charset='utf-8'>" +
				"<title>Resume Preview</title><style>body{margin:0}</style></head>" +
				"<body><iframe sandbox='' srcdoc='" +
				escaped +
				"' style='width:100%;height:100vh;border:none'></iframe></body></html>"
			)
			newWindow.document.close()
		}
	}

	return (
		<div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 py-8">
			<div className="absolute top-4 right-4 flex items-center gap-3">
				<CreditBalance />
				<ThemeToggle />
			</div>

			<div className="container mx-auto px-4 max-w-7xl">
				<div className="text-center mb-8">
					<div className="flex justify-center mb-4">
						<div className="bg-gradient-to-r from-blue-600 to-purple-600 p-3 rounded-full">
							<Sparkles className="h-8 w-8 text-white" />
						</div>
					</div>
					<h1 className="text-4xl font-bold mb-4">Generating Your Resume</h1>
					<p className="text-gray-600 dark:text-gray-400 text-lg">
						Our AI is creating your optimized resume
					</p>
				</div>

				{evaluationContext && (
					<Card className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-800">
						<CardContent className="pt-6">
							<div className="flex items-start gap-4">
								<div className="bg-green-500/20 p-2 rounded-full shrink-0">
									<WandSparkles className="h-5 w-5 text-green-600 dark:text-green-400" />
								</div>
								<div className="flex-1">
									<h3 className="font-semibold text-green-900 dark:text-green-100 mb-1">
										Evaluation Insights Applied
									</h3>
									<p className="text-sm text-green-700 dark:text-green-300 mb-3">
										Your resume is being optimized based on your recent evaluation (score: {evaluationContext.overallScore}/100).
										The AI will focus on improving weak areas, adding missing keywords, and addressing critical issues.
									</p>
									<div className="flex flex-wrap gap-2">
										{evaluationContext.topWeaknesses.slice(0, 3).map((weakness, i) => (
											<Badge key={i} variant="outline" className="text-xs bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20">
												Fix: {weakness}
											</Badge>
										))}
										{evaluationContext.missingKeywords.slice(0, 2).map((keyword, i) => (
											<Badge key={`kw-${i}`} variant="outline" className="text-xs bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20">
												Add: {keyword}
											</Badge>
										))}
									</div>
								</div>
							</div>
						</CardContent>
					</Card>
				)}

				{error && (
					<Card className="mb-8 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
						<CardContent className="pt-6">
							<div className="flex items-center gap-2 text-red-700 dark:text-red-300 mb-3">
								<AlertCircle className="h-5 w-5" />
								<span className="font-medium">{quotaError ? "API Quota Exceeded" : "Generation Error"}</span>
							</div>
							<p className="text-sm text-red-600 dark:text-red-400 mb-4">{error}</p>
							<Button onClick={() => window.location.reload()} variant="outline" size="sm">
								<RefreshCw className="h-3 w-3 mr-2" />
								Retry Generation
							</Button>
						</CardContent>
					</Card>
				)}

				{!isComplete && (
					<Card className="mb-8 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<Loader2 className="h-5 w-5 animate-spin text-blue-600" />
								Generation Progress
							</CardTitle>
						</CardHeader>
						<CardContent className="space-y-6">
							<div>
								<div className="flex justify-between items-center mb-2">
									<span className="text-sm font-medium">{currentStep}</span>
									<span className="text-sm text-gray-500">{Math.round(progress)}%</span>
								</div>
								<Progress value={progress} className="w-full h-3" />
							</div>

							<div className="grid md:grid-cols-3 gap-4 text-center">
								<div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
									<div className="text-2xl font-bold text-blue-600">{generatedFiles.length}</div>
									<div className="text-sm text-gray-600 dark:text-gray-400">Files Generated</div>
								</div>
								<div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
									<div className="text-2xl font-bold text-green-600">{selectedStyles.length}</div>
									<div className="text-sm text-gray-600 dark:text-gray-400">Total Expected</div>
								</div>
								<div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
									<div className="text-2xl font-bold text-purple-600">Gemini</div>
									<div className="text-sm text-gray-600 dark:text-gray-400">AI Powered</div>
								</div>
							</div>
						</CardContent>
					</Card>
				)}

				{isComplete && (
					<Card className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-800">
						<CardHeader>
							<CardTitle className="flex items-center gap-2 text-green-700 dark:text-green-300">
								<CheckCircle className="h-6 w-6" />
								Generation Complete!
							</CardTitle>
						</CardHeader>
						<CardContent>
							<div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
								<div>
									<p className="text-green-600 dark:text-green-400 font-medium">
										{generatedFiles.length} resume{generatedFiles.length !== 1 ? "s" : ""} generated successfully
									</p>
									<p className="text-sm text-gray-600 dark:text-gray-400">
										Download your PDF resumes below
									</p>
								</div>
								<Button onClick={downloadAll} className="flex items-center gap-2 bg-green-600 hover:bg-green-700">
									<Download className="h-4 w-4" />
									Download All Files
								</Button>
							</div>
						</CardContent>
					</Card>
				)}

				{generatedFiles.length > 0 && (
					<div className="space-y-8">
						{generatedFiles.map((file) => (
							<Card key={file.id} className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
								<CardHeader>
									<CardTitle className="flex items-center gap-3">
										<div className="bg-blue-100 dark:bg-blue-900 p-2 rounded-lg">
											<FileText className="h-6 w-6 text-blue-600" />
										</div>
										<div>
											<div>Resume - {styles[file.style]}</div>
											<div className="text-sm font-normal text-gray-500">
												AI-generated - PDF format
											</div>
										</div>
									</CardTitle>
								</CardHeader>
								<CardContent>
									<div className="group border rounded-lg p-4 hover:shadow-lg transition-all duration-200 hover:border-blue-300">
										<div className="aspect-[4/3] bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-800 rounded-lg mb-4 flex items-center justify-center overflow-hidden">
											<div className="text-center">
												<FileText className="h-12 w-12 text-gray-400 mx-auto mb-2" />
												<div className="text-sm text-gray-500">Resume</div>
												<div className="text-xs text-gray-400 mt-1">PDF</div>
											</div>
										</div>
										<div className="space-y-3">
											<div className="flex items-center justify-between">
												<span className="text-sm font-medium">Optimized Resume</span>
												<div className="flex items-center gap-2">
													<Badge variant="outline" className="text-xs">PDF</Badge>
													<span className="text-xs text-gray-500">{file.size}</span>
												</div>
											</div>
											<div className="flex gap-2">
												<Button onClick={() => previewFile(file)} size="sm" variant="outline" className="flex-1">
													Preview
												</Button>
												<Button
													onClick={() => downloadFile(file)}
													size="sm"
													className="flex-1 group-hover:bg-blue-600 transition-colors"
												>
													<Download className="h-3 w-3 mr-2" />
													Download
												</Button>
											</div>
										</div>
									</div>
								</CardContent>
							</Card>
						))}
					</div>
				)}

				{isComplete && (
					<Card className="mt-8 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
						<CardContent className="pt-6">
							<div className="text-center">
								<h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">What&apos;s Next?</h3>
								<p className="text-sm text-blue-700 dark:text-blue-300 mb-4">
									Your optimized resume is ready! Download it and use it for your job applications.
								</p>
								<div className="flex justify-center gap-4">
									<Button variant="outline" onClick={() => router.push("/evaluate")}>
										Evaluate Another Resume
									</Button>
									<Button onClick={downloadAll}>
										<Download className="h-4 w-4 mr-2" />
										Download All Again
									</Button>
								</div>
							</div>
						</CardContent>
					</Card>
				)}
			</div>
		</div>
	)
}
