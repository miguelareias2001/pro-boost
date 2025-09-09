"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Clipboard, Sparkles, FileText, Target, Upload, X } from "lucide-react"

interface EvalResponse {
  overallScore: number
  criteria: { id: string; label: string; score: number; feedback: string }[]
  strengths: string[]
  improvements: string[]
  quickWins: string[]
  atsTips: string[]
  summary: string
  error?: string
}

export default function EvaluatePage() {
  const [resumeText, setResumeText] = useState("")
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [jobDescription, setJobDescription] = useState("")
  const [targetRole, setTargetRole] = useState("")
  const [seniority, setSeniority] = useState<"junior" | "mid" | "senior" | "lead" | "">("")
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<EvalResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type === "application/pdf") {
      setResumeFile(file)
      setResumeText("") // Clear text when file is selected
      setError(null)
    } else {
      setError("Please upload a valid PDF file.")
    }
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError(null)

    const formData = new FormData()
    if (resumeFile) {
      formData.append("resumeFile", resumeFile)
    } else {
      formData.append("resumeText", resumeText)
    }
    formData.append("jobDescription", jobDescription)
    formData.append("targetRole", targetRole)
    if (seniority) {
      formData.append("seniority", seniority)
    }

    try {
      const res = await fetch("/api/evaluate-resume", {
        method: "POST",
        body: formData,
      })

      const data = (await res.json()) as EvalResponse
      if (!res.ok) {
        throw new Error(data?.error || "Failed to evaluate resume")
      }

      setResult(data)
    } catch (e: any) {
      setError(e.message)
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
        setResumeFile(null) // Clear file when text is pasted
      }
    } catch (e) {
      // ignore
    }
  }

  const isSubmitDisabled = loading || (!resumeFile && resumeText.trim().length < 50)

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2"><Sparkles className="h-7 w-7 text-purple-600" /> CV/Resume Evaluator</h1>
            <p className="text-gray-600 dark:text-gray-400">Paste your resume text or upload a PDF. Get a score and actionable feedback.</p>
          </div>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5" /> Your Resume</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={pasteFromClipboard} title="Paste from clipboard" disabled={!!resumeFile}>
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
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Target className="h-5 w-5" /> Targeting (Optional)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input placeholder="Target role (e.g., Senior Frontend Engineer)" value={targetRole} onChange={(e) => setTargetRole(e.target.value)} />
            <select
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:bg-gray-800 dark:border-gray-700"
              value={seniority}
              onChange={(e) => setSeniority(e.target.value as any)}
            >
              <option value="">Seniority (optional)</option>
              <option value="junior">Junior</option>
              <option value="mid">Mid</option>
              <option value="senior">Senior</option>
              <option value="lead">Lead</option>
            </select>
            <Textarea rows={6} placeholder="Paste job description (optional)" value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} />
          </CardContent>
        </Card>

        <div className="flex justify-end mb-8">
          <Button onClick={handleSubmit} disabled={isSubmitDisabled}>
            {loading ? (<><Loader2 className="h-4 w-4 animate-spin mr-2" /> Evaluating...</>) : (<>Evaluate with AI</>)}
          </Button>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <Card>
            <CardHeader>
              <CardTitle>Results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <div className="flex items-center justify-between">
                  <div className="text-lg font-semibold">Overall Score</div>
                  <Badge variant="secondary" className="text-base">{result.overallScore}/100</Badge>
                </div>
                <div className="mt-2">
                  <Progress value={result.overallScore} />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                {result.criteria.map((c) => (
                  <div key={c.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="font-medium">{c.label}</div>
                      <Badge>{c.score}/10</Badge>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{c.feedback}</p>
                  </div>
                ))}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <div className="font-semibold mb-2">Strengths</div>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {result.strengths.map((s, i) => (<li key={i}>{s}</li>))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold mb-2">Improvements</div>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {result.improvements.map((s, i) => (<li key={i}>{s}</li>))}
                  </ul>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <div className="font-semibold mb-2">Quick Wins</div>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {result.quickWins.map((s, i) => (<li key={i}>{s}</li>))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold mb-2">ATS Tips</div>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {result.atsTips.map((s, i) => (<li key={i}>{s}</li>))}
                  </ul>
                </div>
              </div>

              <div>
                <div className="font-semibold mb-2">Summary</div>
                <p className="text-sm text-gray-700 dark:text-gray-300">{result.summary}</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
