"use client"

import { useState, useEffect, useCallback } from "react"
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
} from "lucide-react"

interface FormData {
  fullName: string
  email: string
  phone: string
  address: string
  website: string
  linkedin: string
  professionalSummary: string
  experience: Array<{
    company: string
    position: string
    duration: string
    description: string
  }>
  education: Array<{
    institution: string
    degree: string
    year: string
  }>
  skills: string[]
  jobTitle: string
  company: string
  department: string
}

type GeneratedFile = {
  id: string
  type: string
  style: string
  variation: number
  filename: string
  content: string
  format: "pdf" | "html"
  size: string
}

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
  const selectedTypes = searchParams.getAll("types")

  const [selectedStyles, setSelectedStyles] = useState<string[]>([])
  const [formData, setFormData] = useState<FormData | null>(null)
  const [progress, setProgress] = useState(0)
  const [currentStep, setCurrentStep] = useState("")
  const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([])
  const [isComplete, setIsComplete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Load saved data
    const savedStyles = localStorage.getItem("selectedStyles")
    const savedFormData = localStorage.getItem("formData")

    if (savedStyles) setSelectedStyles(JSON.parse(savedStyles))
    if (savedFormData) setFormData(JSON.parse(savedFormData))
  }, [])

  useEffect(() => {
    if (selectedStyles.length > 0 && formData) {
      startGeneration()
    }
  }, [selectedStyles, formData, startGeneration])

  const startGeneration = useCallback(async () => {
    const totalFiles = selectedTypes.length * selectedStyles.length * 3
    let completedFiles = 0
    setError(null)

    for (const type of selectedTypes) {
      for (const style of selectedStyles) {
        for (let variation = 1; variation <= 3; variation++) {
          setCurrentStep(
            `Generating ${documentOptions[type as keyof typeof documentOptions].title} - ${styles[style as keyof typeof styles]} - Variation ${variation}`,
          )

          try {
            console.log(`Starting generation for ${type}-${style}-${variation}`)

            // Call the actual API to generate content
            const response = await fetch("/api/generate-document", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                type,
                formData,
                style,
                variation,
              }),
            })

            console.log(`API response status: ${response.status}`)

            if (!response.ok) {
              throw new Error(`API Error: ${response.status} ${response.statusText}`)
            }

            const result = await response.json()
            console.log(`API result:`, { hasContent: !!result.content, contentLength: result.content?.length })

            if (result.error) {
              console.error("API returned error:", result.error)
            }

            // Ensure we have content
            if (!result.content || result.content.trim().length === 0) {
              throw new Error("Empty content received from API")
            }

            const file: GeneratedFile = {
              id: `${type}-${style}-${variation}`,
              type,
              style,
              variation,
              filename: `${type}-${style}-v${variation}.${documentOptions[type as keyof typeof documentOptions].format}`,
              content: result.content,
              format: documentOptions[type as keyof typeof documentOptions].format,
              size: `${Math.round(result.content.length / 1024)} KB`,
            }

            console.log(`Generated file:`, { id: file.id, size: file.size, hasContent: !!file.content })

            setGeneratedFiles((prev) => [...prev, file])
            completedFiles++
            setProgress((completedFiles / totalFiles) * 100)

            // Small delay to show progress
            await new Promise((resolve) => setTimeout(resolve, 500))
          } catch (error) {
            console.error("Generation error:", error)
            setError(
              `Failed to generate ${type} - ${style} - Variation ${variation}: ${error instanceof Error ? error.message : "Unknown error"}`,
            )

            // Continue with other files even if one fails
            completedFiles++
            setProgress((completedFiles / totalFiles) * 100)
          }
        }
      }
    }

    setCurrentStep("Generation complete!")
    setIsComplete(true)
  }, [selectedTypes, selectedStyles, formData])

  const generatePDF = async (htmlContent: string, filename: string) => {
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

      // Helper function to add text with automatic line wrapping
      const addText = (text: string, fontSize: number, isBold: boolean = false, indent: number = 0) => {
        pdf.setFontSize(fontSize)
        pdf.setFont(undefined, isBold ? "bold" : "normal")
        
        const lines = pdf.splitTextToSize(text, maxWidth - indent)
        
        for (const line of lines) {
          // Check if we need a new page
          if (yPosition > pageHeight - 30) {
            pdf.addPage()
            yPosition = margin
          }
          
          pdf.text(line, margin + indent, yPosition)
          yPosition += fontSize * 0.35 + 2 // Better line spacing based on font size
        }
        
        return yPosition
      }

      // Helper function to add section spacing
      const addSectionSpacing = () => {
        yPosition += 8
      }

      if (formData && filename.includes("resume")) {
        // Generate structured resume PDF
        
        // Header - Name and Contact Info
        if (formData.fullName) {
          addText(formData.fullName.toUpperCase(), 20, true)
          yPosition += 4
        }
        
        // Contact information on one line if possible
        const contactInfo = []
        if (formData.email) contactInfo.push(formData.email)
        if (formData.phone) contactInfo.push(formData.phone)
        if (formData.address) contactInfo.push(formData.address)
        
        if (contactInfo.length > 0) {
          addText(contactInfo.join(" • "), 11, false)
        }
        
        // Links
        const links = []
        if (formData.website) links.push(formData.website)
        if (formData.linkedin) links.push(formData.linkedin)
        
        if (links.length > 0) {
          addText(links.join(" • "), 11, false)
        }
        
        addSectionSpacing()

        // Professional Summary
        if (formData.professionalSummary && formData.professionalSummary.trim()) {
          addText("PROFESSIONAL SUMMARY", 14, true)
          yPosition += 2
          addText(formData.professionalSummary.trim(), 11, false)
          addSectionSpacing()
        }

        // Work Experience
        if (formData.experience && formData.experience.length > 0) {
          const validExperience = formData.experience.filter(exp => 
            exp.company?.trim() || exp.position?.trim() || exp.description?.trim()
          )
          
          if (validExperience.length > 0) {
            addText("WORK EXPERIENCE", 14, true)
            yPosition += 4
            
            validExperience.forEach((exp, index) => {
              if (exp.company?.trim()) {
                addText(exp.company.trim(), 12, true)
              }
              
              if (exp.position?.trim() || exp.duration?.trim()) {
                const positionLine = []
                if (exp.position?.trim()) positionLine.push(exp.position.trim())
                if (exp.duration?.trim()) positionLine.push(exp.duration.trim())
                addText(positionLine.join(" • "), 11, false)
              }
              
              if (exp.description?.trim()) {
                yPosition += 1
                addText(exp.description.trim(), 10, false, 5)
              }
              
              // Add space between experiences except for the last one
              if (index < validExperience.length - 1) {
                yPosition += 6
              }
            })
            
            addSectionSpacing()
          }
        }

        // Education
        if (formData.education && formData.education.length > 0) {
          const validEducation = formData.education.filter(edu => 
            edu.institution?.trim() || edu.degree?.trim() || edu.year?.trim()
          )
          
          if (validEducation.length > 0) {
            addText("EDUCATION", 14, true)
            yPosition += 4
            
            validEducation.forEach((edu, index) => {
              if (edu.institution?.trim()) {
                addText(edu.institution.trim(), 12, true)
              }
              
              if (edu.degree?.trim() || edu.year?.trim()) {
                const eduLine = []
                if (edu.degree?.trim()) eduLine.push(edu.degree.trim())
                if (edu.year?.trim()) eduLine.push(edu.year.trim())
                addText(eduLine.join(" • "), 11, false)
              }
              
              // Add space between education entries except for the last one
              if (index < validEducation.length - 1) {
                yPosition += 4
              }
            })
            
            addSectionSpacing()
          }
        }

        // Skills
        if (formData.skills && formData.skills.length > 0) {
          addText("SKILLS", 14, true)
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
          pdf.setFont(undefined, isBold ? "bold" : "normal")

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
        // For PDF files - generate actual PDF
        const pdf = await generatePDF(file.content, file.filename)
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

        {error && (
          <Card className="mb-8 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800">
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
                <AlertCircle className="h-5 w-5" />
                <span className="font-medium">Generation Error</span>
              </div>
              <p className="text-sm text-red-600 dark:text-red-400 mt-2">{error}</p>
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
                    {selectedTypes.length * selectedStyles.length * 3}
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
                          3 AI-generated variations • {option.format.toUpperCase()} format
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
                              <div className="text-sm text-gray-500">Variation {file.variation}</div>
                              <div className="text-xs text-gray-400 mt-1">{file.format.toUpperCase()}</div>
                            </div>
                          </div>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">Variation {file.variation}</span>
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
