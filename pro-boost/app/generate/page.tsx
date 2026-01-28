"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import {
  Download,
  FileText,
  CreditCard,
  Mail,
  CheckCircle,
  Loader2,
  Sparkles,
  RefreshCw,
  AlertCircle,
  WandSparkles,
} from "lucide-react"
import type { DocumentType, FormData, StyleType, GeneratedFile, GenerateDocumentResponse, ExperienceEntry, EducationEntry } from "@/lib/types"
import { loadEvaluationSummary, type EvaluationSummary } from "@/lib/evaluate/summary"
import { formatPrice, getResumePriceAfterEval, PRICING } from "@/lib/pricing"

const documentOptions = {
  resume: { title: "Resume", icon: FileText, format: "pdf" as const },
  "business-card": { title: "Business Card", icon: CreditCard, format: "html" as const },
  "email-signature": { title: "Email Signature", icon: Mail, format: "html" as const },
}

const styles = {
  modern: "Modern",
  classic: "Classic",
  creative: "Creative",
  minimal: "Minimal",
  corporate: "Corporate",
  vibrant: "Vibrant",
}

export default function GeneratePage() {
  const searchParams = useSearchParams()
  const selectedTypes = searchParams.getAll("types") as DocumentType[]

  const [selectedStyles, setSelectedStyles] = useState<StyleType[]>([])
  const [formData, setFormData] = useState<FormData | null>(null)
  const [progress, setProgress] = useState(0)
  const [currentStep, setCurrentStep] = useState("")
  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([])
  const [isComplete, setIsComplete] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [quotaError, setQuotaError] = useState(false)
  const generationStartedRef = useRef(false)
  const [evaluationContext, setEvaluationContext] = useState<EvaluationSummary | null>(null)

  useEffect(() => {
    // Load saved data
    const savedStyles = localStorage.getItem("selectedStyles")
    const savedFormData = localStorage.getItem("formData")

    if (savedStyles) setSelectedStyles(JSON.parse(savedStyles))
    if (savedFormData) setFormData(JSON.parse(savedFormData))

    // Load evaluation context if coming from evaluation flow
    const evalSummary = loadEvaluationSummary()
    if (evalSummary) {
      setEvaluationContext(evalSummary)
      console.log("Loaded evaluation context:", evalSummary)
    }
  }, [])

  // Helper function for delay
  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

  // Helper function to extract wait time from error message
  const extractWaitTime = (errorMsg: string): number | null => {
    const match = errorMsg.match(/Please retry in ([\d.]+)s/)
    return match ? Math.ceil(parseFloat(match[1]) * 1000) : null
  }

  // Fetch with automatic retry for transient errors (not quota)
  const fetchWithRetry = async (
    type: DocumentType,
    style: StyleType,
    maxRetries = 3
  ): Promise<{ response: Response; result: GenerateDocumentResponse & { quotaExceeded?: boolean } } | null> => {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const response = await fetch("/api/generate-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, formData, style, evaluationContext }),
      })

      const result = await response.json() as GenerateDocumentResponse & { quotaExceeded?: boolean }

      // If no error or quota error, return immediately
      if (!result.error) return { response, result }
      if (result.quotaExceeded || result.error.includes("quota")) return null

      // For transient errors, retry with exponential backoff
      if (attempt < maxRetries - 1) {
        const waitTime = Math.pow(2, attempt) * 1000 // 1s, 2s, 4s
        console.log(`Retry attempt ${attempt + 1}/${maxRetries} after ${waitTime}ms`)
        await delay(waitTime)
      }
    }

    return null
  }

  // Define before useEffect to avoid TDZ
  const startGeneration = useCallback(async () => {
    const totalFiles = selectedTypes.length * selectedStyles.length
    let completedFiles = 0
    setError(null)

    for (const type of selectedTypes) {
      for (const style of selectedStyles) {
        setCurrentStep(
          `Generating ${documentOptions[type as keyof typeof documentOptions].title} - ${styles[style as keyof typeof styles]}`,
        )

        try {
          console.log(`Starting generation for ${type}-${style}`)

          // Use fetchWithRetry for transient errors
          const fetchResult = await fetchWithRetry(type, style)

          if (!fetchResult) {
            // Auto-retry exhausted - skip this file
            completedFiles++
            setProgress((completedFiles / totalFiles) * 100)
            continue
          }

          const { response, result } = fetchResult
          console.log(`API result:`, { hasContent: !!result.content, contentLength: result.content?.length })

          // Check for quota error (no auto-retry for quota)
          if (result.quotaExceeded || result.error?.includes("quota")) {
            const waitTime = extractWaitTime(result.error || "")
            const waitMessage = waitTime ? ` Please wait ${Math.ceil(waitTime / 1000)} seconds before retrying.` : ""

            setError(`${result.error || "API quota exceeded"}${waitMessage}`)
            setQuotaError(true)
            completedFiles++
            setProgress((completedFiles / totalFiles) * 100)
            continue
          }

          if (!result.content || result.content.trim().length === 0) {
            throw new Error("Empty content received from API")
          }

          const file: GeneratedFile = {
            id: `${type}-${style}`,
            type,
            style,
            variation: 1,
            filename: `${type}-${style}.${documentOptions[type as keyof typeof documentOptions].format}`,
            content: result.content,
            format: documentOptions[type as keyof typeof documentOptions].format,
            size: `${Math.round(result.content.length / 1024)} KB`,
          }

          // Avoid duplicate entries if effect runs twice (React Strict Mode)
          setGeneratedFiles((prev) => (prev.some((f) => f.id === file.id) ? prev : [...prev, file]))
          completedFiles++
          setProgress((completedFiles / totalFiles) * 100)

          await delay(500)
        } catch (error) {
          console.error("Generation error:", error)
          setError(
            `Failed to generate ${type} - ${style}: ${error instanceof Error ? error.message : "Unknown error"}`,
          )

          completedFiles++
          setProgress((completedFiles / totalFiles) * 100)
        }
      }
    }

    setCurrentStep("Generation complete!")
    setIsComplete(true)
  }, [selectedTypes, selectedStyles, formData, evaluationContext])

  // Now safe to reference startGeneration; guard to run only once per mount
  useEffect(() => {
    if (selectedStyles.length > 0 && formData && !generationStartedRef.current) {
      generationStartedRef.current = true
      startGeneration()
    }
  }, [selectedStyles, formData, startGeneration])

  const generatePDF = async (htmlContent: string, filename: string, style: StyleType) => {
    try {
      // Import jsPDF dynamically to avoid SSR issues
      const { jsPDF } = await import("jspdf")

      // Parse form data from localStorage to create structured PDF
      const savedFormData = localStorage.getItem("formData")
      const formData = savedFormData ? JSON.parse(savedFormData) : null

      // Create PDF with better formatting for resumes
      const pdf = new jsPDF("p", "mm", "a4")
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const margin = 20
      const maxWidth = pageWidth - margin * 2
      let yPosition = margin

      // ----- Style-aware theming for resume PDFs -----
      const themes: Record<StyleType, {
        primary: [number, number, number]
        secondary: [number, number, number]
        text: [number, number, number]
        headingCase: "uppercase" | "title"
        font: "helvetica" | "times"
        headerFill: boolean
      }> = {
        modern: {
          primary: [59, 130, 246], // #3B82F6
          secondary: [219, 234, 254], // #DBEAFE
          text: [17, 24, 39], // #111827
          headingCase: "uppercase",
          font: "helvetica",
          headerFill: true,
        },
        classic: {
          primary: [31, 41, 55], // #1F2937
          secondary: [229, 231, 235], // #E5E7EB
          text: [17, 24, 39],
          headingCase: "title",
          font: "times",
          headerFill: false,
        },
        creative: {
          primary: [124, 58, 237], // #7C3AED
          secondary: [168, 85, 247], // #A855F7
          text: [17, 24, 39],
          headingCase: "uppercase",
          font: "helvetica",
          headerFill: true,
        },
        minimal: {
          primary: [0, 0, 0], // #000000
          secondary: [107, 114, 128], // #6B7280
          text: [17, 24, 39],
          headingCase: "uppercase",
          font: "helvetica",
          headerFill: false,
        },
        corporate: {
          primary: [30, 58, 138], // #1E3A8A
          secondary: [55, 48, 163], // #3730A3
          text: [17, 24, 39],
          headingCase: "uppercase",
          font: "helvetica",
          headerFill: true,
        },
        vibrant: {
          primary: [234, 88, 12], // #EA580C
          secondary: [220, 38, 38], // #DC2626
          text: [17, 24, 39],
          headingCase: "uppercase",
          font: "helvetica",
          headerFill: true,
        },
      }

      const theme = themes[style] || themes.modern

      // Helpers
      const setTextRgb = (rgb: [number, number, number]) => pdf.setTextColor(rgb[0], rgb[1], rgb[2])
      const setDrawRgb = (rgb: [number, number, number]) => pdf.setDrawColor(rgb[0], rgb[1], rgb[2])
      const setFillRgb = (rgb: [number, number, number]) => pdf.setFillColor(rgb[0], rgb[1], rgb[2])

      // Apply base font and text color
      pdf.setFont(theme.font, "normal")
      setTextRgb(theme.text)

      // Helper function to add text with automatic line wrapping
      const addText = (text: string, fontSize: number, isBold: boolean = false, indent: number = 0) => {
        pdf.setFontSize(fontSize)
        pdf.setFont(theme.font, isBold ? "bold" : "normal")
        const lines = pdf.splitTextToSize(text, maxWidth - indent)

        for (const line of lines) {
          // Check if we need a new page
          if (yPosition > pageHeight - 30) {
            pdf.addPage()
            pdf.setFont(theme.font, "normal")
            setTextRgb(theme.text)
            yPosition = margin
          }

          pdf.text(line, margin + indent, yPosition)
          yPosition += fontSize * 0.35 + 2 // Better line spacing based on font size
        }

        return yPosition
      }

      // Helper function to add section spacing
      const addSectionSpacing = (amount: number = 8) => {
        yPosition += amount
      }

      // Helper to draw a separator line
      const drawSeparator = (thickness: number = 0.5) => {
        setDrawRgb(theme.headerFill ? theme.secondary : theme.primary)
        pdf.setLineWidth(thickness)
        pdf.line(margin, yPosition, pageWidth - margin, yPosition)
        yPosition += 4
      }

      if (formData && filename.includes("resume")) {
        // Styled header
        if (theme.headerFill) {
          setFillRgb(theme.primary)
          pdf.rect(0, 0, pageWidth, 28, "F")
          setTextRgb([255, 255, 255])
          pdf.setFont(theme.font, "bold")
          pdf.setFontSize(20)
          pdf.text((formData.fullName || "").toUpperCase(), margin, 18)
          pdf.setFont(theme.font, "normal")
          pdf.setFontSize(11)
          const roleLine = [formData.jobTitle, formData.company].filter(Boolean).join(" • ")
          if (roleLine) {
            pdf.text(roleLine, margin, 24)
          }
          setTextRgb(theme.text)
          yPosition = 36
        } else {
          // Minimal/classic header
          pdf.setFont(theme.font, "bold")
          pdf.setFontSize(20)
          const nameText = theme.headingCase === "uppercase" ? (formData.fullName || "").toUpperCase() : (formData.fullName || "")
          pdf.text(nameText, margin, yPosition)
          yPosition += 6
          pdf.setFont(theme.font, "normal")
          pdf.setFontSize(11)
          const roleLine = [formData.jobTitle, formData.company].filter(Boolean).join(" • ")
          if (roleLine) {
            pdf.text(roleLine, margin, yPosition)
            yPosition += 6
          }
          drawSeparator(0.4)
        }

        // Contact info
        const contactInfo: string[] = []
        if (formData.email) contactInfo.push(formData.email)
        if (formData.phone) contactInfo.push(formData.phone)
        if (formData.address) contactInfo.push(formData.address)
        if (contactInfo.length > 0) {
          pdf.setFont(theme.font, "normal")
          pdf.setFontSize(10)
          addText(contactInfo.join(" • "), 10, false)
        }
        const links: string[] = []
        if (formData.website) links.push(formData.website)
        if (formData.linkedin) links.push(formData.linkedin)
        if (links.length > 0) {
          addText(links.join(" • "), 10, false)
        }

        addSectionSpacing(theme.headerFill ? 6 : 8)

        // Section: Professional Summary
        if (formData.professionalSummary && formData.professionalSummary.trim()) {
          setTextRgb(theme.primary)
          pdf.setFont(theme.font, "bold")
          const heading = theme.headingCase === "uppercase" ? "PROFESSIONAL SUMMARY" : "Professional Summary"
          addText(heading, 14, true)
          setTextRgb(theme.text)
          yPosition += 2
          addText(formData.professionalSummary.trim(), 11, false)
          addSectionSpacing(6)
        }

        // Section: Work Experience
        if (formData.experience && formData.experience.length > 0) {
          const validExperience = formData.experience.filter((exp: ExperienceEntry) =>
            exp.company?.trim() || exp.position?.trim() || exp.description?.trim()
          )

          if (validExperience.length > 0) {
            setTextRgb(theme.primary)
            pdf.setFont(theme.font, "bold")
            const heading = theme.headingCase === "uppercase" ? "WORK EXPERIENCE" : "Work Experience"
            addText(heading, 14, true)
            setTextRgb(theme.text)
            yPosition += 2

            validExperience.forEach((exp: ExperienceEntry, index: number) => {
              if (exp.company?.trim()) {
                addText(exp.company.trim(), 12, true)
              }

              if (exp.position?.trim() || exp.duration?.trim()) {
                const positionLine: string[] = []
                if (exp.position?.trim()) positionLine.push(exp.position.trim())
                if (exp.duration?.trim()) positionLine.push(exp.duration.trim())
                addText(positionLine.join(" • "), 11, false)
              }

              if (exp.description?.trim()) {
                yPosition += 1
                // Styled bullet indicator depending on theme
                const bulletPrefix = theme === themes.classic ? "– " : "• "
                const desc = exp.description.trim().split(/\n|\r/).map((d: string) => d.trim()).filter(Boolean)
                if (desc.length > 0) {
                  desc.forEach((d) => addText(`${bulletPrefix}${d}`, 10, false, 5))
                } else {
                  addText(exp.description.trim(), 10, false, 5)
                }
              }

              // Separator between experiences
              if (index < validExperience.length - 1) {
                addSectionSpacing(4)
                drawSeparator(0.2)
                addSectionSpacing(2)
              }
            })

            addSectionSpacing(4)
          }
        }

        // Section: Education
        if (formData.education && formData.education.length > 0) {
          const validEducation = formData.education.filter((edu: EducationEntry) =>
            edu.institution?.trim() || edu.degree?.trim() || edu.year?.trim()
          )

          if (validEducation.length > 0) {
            setTextRgb(theme.primary)
            pdf.setFont(theme.font, "bold")
            const heading = theme.headingCase === "uppercase" ? "EDUCATION" : "Education"
            addText(heading, 14, true)
            setTextRgb(theme.text)
            yPosition += 2

            validEducation.forEach((edu: EducationEntry, index: number) => {
              if (edu.institution?.trim()) {
                addText(edu.institution.trim(), 12, true)
              }

              if (edu.degree?.trim() || edu.year?.trim()) {
                const eduLine: string[] = []
                if (edu.degree?.trim()) eduLine.push(edu.degree.trim())
                if (edu.year?.trim()) eduLine.push(edu.year.trim())
                addText(eduLine.join(" • "), 11, false)
              }

              if (index < validEducation.length - 1) {
                addSectionSpacing(4)
              }
            })

            addSectionSpacing(4)
          }
        }

        // Section: Skills
        if (formData.skills && formData.skills.length > 0) {
          setTextRgb(theme.primary)
          pdf.setFont(theme.font, "bold")
          const heading = theme.headingCase === "uppercase" ? "SKILLS" : "Skills"
          addText(heading, 14, true)
          setTextRgb(theme.text)
          yPosition += 2

          // Group skills in lines to make better use of space
          const skillsText = formData.skills.join(" • ")
          addText(skillsText, 11, false)
        }

      } else {
        // Fallback to basic HTML parsing for non-resume documents
        const tempDiv = document.createElement("div")
        tempDiv.innerHTML = htmlContent
        tempDiv.style.position = "absolute"
        tempDiv.style.left = "-9999px"
        document.body.appendChild(tempDiv)

        const textContent = tempDiv.innerText || tempDiv.textContent || ""
        const lines = textContent.split("\n").filter((line) => line.trim())

        for (const line of lines) {
          if (!line.trim()) continue

          // Simple formatting based on content patterns
          const isHeader = line.length < 50 && !line.includes(".")
          const fontSize = isHeader ? 14 : 11
          const isBold = isHeader

          if (yPosition > pageHeight - 30) {
            pdf.addPage()
            yPosition = margin
          }

          pdf.setFontSize(fontSize)
          pdf.setFont(theme.font, isHeader ? "bold" : "normal")

          const splitLines = pdf.splitTextToSize(line, maxWidth)
          for (const splitLine of splitLines) {
            if (yPosition > pageHeight - 30) {
              pdf.addPage()
              yPosition = margin
            }
            pdf.text(splitLine, margin, yPosition)
            yPosition += fontSize * 0.35 + 2
          }

          if (isHeader) {
            yPosition += 4
          }
        }

        document.body.removeChild(tempDiv)
      }

      return pdf
    } catch (error) {
      console.error("PDF generation error:", error)
      throw new Error("Failed to generate PDF")
    }
  }

  const downloadFile = async (file: GeneratedFile) => {
    try {
      console.log(`Downloading file:`, { id: file.id, format: file.format, hasContent: !!file.content })

      if (!file.content || file.content.trim().length === 0) {
        alert("File content is empty. Please regenerate the document.")
        return
      }

      let blob: Blob
      let mimeType: string

      if (file.format === "html") {
        // For HTML files
        mimeType = "text/html"
        blob = new Blob([file.content], { type: mimeType })
      } else {
        // For PDF files - generate actual PDF with style-aware theming
        const pdf = await generatePDF(file.content, file.filename, file.style)
        const pdfBlob = pdf.output("blob")
        blob = pdfBlob
        mimeType = "application/pdf"
      }

      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = file.filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      console.log(`Successfully downloaded: ${file.filename}`)
    } catch (error) {
      console.error("Download error:", error)
      alert(`Failed to download file: ${error instanceof Error ? error.message : "Unknown error"}`)
    }
  }

  const downloadAll = () => {
    generatedFiles.forEach((file, index) => {
      setTimeout(() => downloadFile(file), index * 1000) // Longer delay for PDF generation
    })
  }

  const previewFile = (file: GeneratedFile) => {
    if (!file.content || file.content.trim().length === 0) {
      alert("File content is empty. Please regenerate the document.")
      return
    }

    const newWindow = window.open("", "_blank")
    if (newWindow) {
      newWindow.document.write(file.content)
      newWindow.document.close()
    }
  }

  const groupedFiles = generatedFiles.reduce(
    (acc, file) => {
      const key = `${file.type}-${file.style}`
      if (!acc[key]) acc[key] = []
      acc[key].push(file)
      return acc
    },
    {} as Record<string, GeneratedFile[]>,
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 py-8">
      <div className="container mx-auto px-4 max-w-7xl">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-3 rounded-full">
              <Sparkles className="h-8 w-8 text-white" />
            </div>
          </div>
          <h1 className="text-4xl font-bold mb-4">Generating Your Documents</h1>
          <p className="text-gray-600 dark:text-gray-400 text-lg">
            Our AI is creating personalized versions of your documents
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
                  <div className="mt-3 text-xs text-green-600 dark:text-green-400">
                    ✓ 15% evaluation discount applied: {formatPrice(getResumePriceAfterEval())} (regularly {formatPrice(PRICING.individual.resume)})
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
              {quotaError && (
                <div className="space-y-3">
                  <p className="text-sm text-red-600 dark:text-red-400">
                    This error occurs when the Gemini API free tier quota is exceeded. You can:
                  </p>
                  <ul className="text-sm text-red-600 dark:text-red-400 list-disc list-inside space-y-1">
                    <li>Wait for the quota to reset</li>
                    <li>Upgrade your Google AI Studio API key to a paid tier</li>
                    <li>Check your usage at <a href="https://ai.dev/rate-limit" target="_blank" rel="noopener" className="underline">ai.dev/rate-limit</a></li>
                  </ul>
                  <Button onClick={() => window.location.reload()} variant="outline" size="sm">
                    <RefreshCw className="h-3 w-3 mr-2" />
                    Retry Generation
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {!isComplete && (
          <Card className="mb-8 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <div className="relative">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  <RefreshCw className="h-3 w-3 absolute top-1 left-1 animate-pulse text-blue-400" />
                </div>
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
                  <div className="text-2xl font-bold text-green-600">
                    {selectedTypes.length * selectedStyles.length}
                  </div>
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
                    {generatedFiles.length} files generated successfully
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    PDF files are generated as actual PDFs, HTML files as web pages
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
            {Object.values(groupedFiles).map((files) => {
              const { type, style } = files[0]
              const option = documentOptions[type as keyof typeof documentOptions]
              if (!option) return null
              const Icon = option.icon

              return (
                <Card key={`${type}-${style}`} className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <div className="bg-blue-100 dark:bg-blue-900 p-2 rounded-lg">
                        <Icon className="h-6 w-6 text-blue-600" />
                      </div>
                      <div>
                        <div>
                          {option.title} - {styles[style as keyof typeof styles]}
                        </div>
                        <div className="text-sm font-normal text-gray-500">
                          AI-generated • {option.format.toUpperCase()} format
                        </div>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-3 gap-6">
                      {files.map((file) => (
                        <div
                          key={file.id}
                          className="group border rounded-lg p-4 hover:shadow-lg transition-all duration-200 hover:border-blue-300"
                        >
                          <div className="aspect-[4/3] bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-800 rounded-lg mb-4 flex items-center justify-center overflow-hidden">
                            <div className="text-center">
                              <Icon className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                              <div className="text-sm text-gray-500">Version 1</div>
                              <div className="text-xs text-gray-400 mt-1">{file.format.toUpperCase()}</div>
                            </div>
                          </div>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">Version 1</span>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {file.format.toUpperCase()}
                                </Badge>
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
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {isComplete && (
          <Card className="mt-8 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
            <CardContent className="pt-6">
              <div className="text-center">
                <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">What&apos;s Next?</h3>
                <p className="text-sm text-blue-700 dark:text-blue-300 mb-4">
                  Your documents are ready! PDF files are generated as actual PDFs that can be opened in any PDF reader.
                </p>
                <div className="flex justify-center gap-4">
                  <Button variant="outline" onClick={() => (window.location.href = "/")}>
                    Create More Documents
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
