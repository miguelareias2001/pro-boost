"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Loader2, Clipboard, Sparkles, FileText, Target, Upload, X, CreditCard, Shield, WandSparkles, ArrowRight, AlertCircle, RefreshCw } from "lucide-react"
import { loadStripe, Stripe } from "@stripe/stripe-js"
import { Elements, CardElement, useStripe, useElements } from "@stripe/react-stripe-js"
import { PRICING, euroToCents, formatPrice, getResumePriceAfterEval } from "@/lib/pricing"
import { ScoreOverview } from "@/components/evaluate/ScoreOverview"
import { RadarChart } from "@/components/evaluate/RadarChart"
import { createEvaluationSummary, saveEvaluationSummary, type EvaluationSummary } from "@/lib/evaluate/summary"
import type { EnhancedEvaluateResumeResponse } from "@/lib/types"

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)
const EVALUATION_PRICE_EUR = PRICING.services["resume-evaluation"]
const EVALUATION_PRICE_CENTS = euroToCents(EVALUATION_PRICE_EUR)
const RESUME_AFTER_EVAL_PRICE = getResumePriceAfterEval()

type EvalResponse = EnhancedEvaluateResumeResponse

// --- Payment Form Component ---
function PaymentForm({ onSuccessfulPayment }: { onSuccessfulPayment: () => void }) {
  const stripe = useStripe()
  const elements = useElements()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [clientSecret, setClientSecret] = useState<string | null>(null)

  useEffect(() => {
    // Create PaymentIntent as soon as the form loads
    fetch("/api/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: EVALUATION_PRICE_CENTS, types: ["resume-evaluation"], styles: ["n-a"], formData: { fullName: "Resume Evaluation" } }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.clientSecret) {
          setClientSecret(data.clientSecret)
        } else {
          setError("Could not initialize payment.")
        }
      })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!stripe || !elements || !clientSecret) {
      return
    }
    setLoading(true)
    setError(null)

    const cardElement = elements.getElement(CardElement)
    if (!cardElement) {
      setError("Card element not found.")
      setLoading(false)
      return
    }

    const { error: paymentError, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
      payment_method: { card: cardElement },
    })

    if (paymentError) {
      setError(paymentError.message || "An unknown payment error occurred.")
      setLoading(false)
    } else if (paymentIntent?.status === "succeeded") {
      setLoading(false)
      onSuccessfulPayment()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <CardElement options={{ hidePostalCode: true }} className="p-3 border rounded-lg bg-gray-100 dark:bg-gray-800" />
      {error && <div className="text-red-600 text-sm text-center">{error}</div>}
      <Button type="submit" className="w-full" size="lg" disabled={loading || !stripe || !elements || !clientSecret}>
        {loading ? "Processing..." : `Pay ${formatPrice(EVALUATION_PRICE_EUR)}`}
      </Button>
      <div className="flex items-center gap-2 text-xs text-gray-500 justify-center">
        <Shield className="h-3 w-3" />
        <span>Secure payment powered by Stripe</span>
      </div>
    </form>
  )
}


// --- Main Evaluate Page Component ---
export default function EvaluatePage() {
  const [resumeText, setResumeText] = useState("")
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [jobDescription, setJobDescription] = useState("")
  const [targetRole, setTargetRole] = useState("")
  const [seniority, setSeniority] = useState<"junior" | "mid" | "senior" | "lead" | "">("")
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<EvalResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [evaluationError, setEvaluationError] = useState<string | null>(null)
  const [isEvalQuotaError, setIsEvalQuotaError] = useState(false)
  const [showPaymentDialog, setShowPaymentDialog] = useState(false)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type === "application/pdf") {
      setResumeFile(file)
      setResumeText("")
      setError(null)
    } else {
      setError("Please upload a valid PDF file.")
    }
  }

  const performEvaluation = async () => {
    setLoading(true)
    setError(null)
    setEvaluationError(null)
    setIsEvalQuotaError(false)
    setShowPaymentDialog(false)

    const formData = new FormData()
    if (resumeFile) formData.append("resumeFile", resumeFile)
    else formData.append("resumeText", resumeText)
    formData.append("jobDescription", jobDescription)
    formData.append("targetRole", targetRole)
    if (seniority) formData.append("seniority", seniority)

    try {
      const res = await fetch("/api/evaluate-resume", {
        method: "POST",
        body: formData,
      })

      const data = (await res.json()) as EvalResponse & { error?: string | { message: string; code?: number } }

      // Handle error responses from API
      if (!res.ok || data.error) {
        // Extract error message - handle both string and object formats
        let errorMessage = "Failed to evaluate resume"

        if (typeof data.error === "string") {
          errorMessage = data.error
        } else if (typeof data.error === "object" && data.error?.message) {
          errorMessage = data.error.message
        }

        // Detect quota or overload errors
        const isQuotaOrOverload = errorMessage.toLowerCase().includes("quota") ||
          errorMessage.toLowerCase().includes("overloaded") ||
          errorMessage.toLowerCase().includes("overload") ||
          errorMessage.toLowerCase().includes("limit") ||
          errorMessage.toLowerCase().includes("unavailable")

        if (isQuotaOrOverload) {
          setEvaluationError(
            "The AI service is currently unavailable due to high demand. Please try again in a few moments."
          )
          setIsEvalQuotaError(true)
        } else {
          setEvaluationError(errorMessage)
        }

        setResult(null)
        return
      }

      // Clear error on success
      setEvaluationError(null)
      setIsEvalQuotaError(false)
      setResult(data)
    } catch (e: any) {
      // Handle network errors or other exceptions
      const errorMessage = e?.message || "An unexpected error occurred"

      const isQuotaOrOverload = errorMessage.toLowerCase().includes("quota") ||
        errorMessage.toLowerCase().includes("overloaded") ||
        errorMessage.toLowerCase().includes("overload") ||
        errorMessage.toLowerCase().includes("limit")

      if (isQuotaOrOverload) {
        setEvaluationError(
          "The AI service is currently unavailable due to high demand. Please try again in a few moments."
        )
        setIsEvalQuotaError(true)
      } else {
        setEvaluationError(errorMessage)
      }

      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  const handleInitiateEvaluation = () => {
    setError(null)
    if (isSubmitDisabled) return
    setShowPaymentDialog(true)
  }

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text) {
        setResumeText(text)
        setResumeFile(null)
      }
    } catch (e) {
      // ignore
    }
  }

  const handleFixWithAI = () => {
    if (!result) return

    // Save extracted resume data as FormData for subsequent generation
    if (result.extractedData) {
      localStorage.setItem("formData", JSON.stringify(result.extractedData))
    }

    const summary = createEvaluationSummary(result)
    saveEvaluationSummary(summary)
    // Navigate to generate page with evaluation context
    window.location.href = "/styles?types=resume&fromEvaluation=true"
  }

  const isSubmitDisabled = loading || (!resumeFile && resumeText.trim().length < 50)

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2"><Sparkles className="h-7 w-7 text-purple-600" /> CV/Resume Evaluator</h1>
            <p className="text-gray-600 dark:text-gray-400">Get a detailed, AI-powered score and actionable feedback for just {formatPrice(EVALUATION_PRICE_EUR)}.</p>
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
          <Button onClick={handleInitiateEvaluation} disabled={isSubmitDisabled}>
            {loading ? (<><Loader2 className="h-4 w-4 animate-spin mr-2" /> Evaluating...</>) : (<>Evaluate with AI for {formatPrice(EVALUATION_PRICE_EUR)}</>)}
          </Button>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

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

        {/* Payment Dialog */}
        <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><CreditCard className="h-5 w-5" /> Complete Payment</DialogTitle>
              <DialogDescription>
                Your detailed resume evaluation costs {formatPrice(EVALUATION_PRICE_EUR)}. Please enter your payment details below.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <Elements stripe={stripePromise}>
                <PaymentForm onSuccessfulPayment={performEvaluation} />
              </Elements>
            </div>
          </DialogContent>
        </Dialog>

        {result && (
          <div className="space-y-6">
            {/* Hero CTA Banner */}
            <Card className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border-purple-500/20">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <WandSparkles className="h-5 w-5 text-purple-600" />
                      <h3 className="text-lg font-semibold">Let AI Fix the Issues Found</h3>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Your resume scored <span className="font-bold text-foreground">{result.overallScore}/100</span>.
                      Generate an optimized resume that addresses all the weaknesses identified above.
                    </p>
                    <Badge variant="outline" className="mt-2 bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20">
                      15% off since you just evaluated
                    </Badge>
                  </div>
                  <Button onClick={handleFixWithAI} size="lg" className="shrink-0">
                    <WandSparkles className="h-4 w-4 mr-2" />
                    Generate for {formatPrice(RESUME_AFTER_EVAL_PRICE)}
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Score Overview */}
            <ScoreOverview response={result} />

            {/* Radar Chart */}
            <RadarChart response={result} />

            {/* Context-Aware CTA after Score Overview */}
            <Card className="border-blue-500/20">
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex-1">
                    <h4 className="font-semibold mb-1">
                      {result.readinessLevel === "not-ready" && "Critical Issues Detected"}
                      {result.readinessLevel === "needs-work" && "Improve Your Score"}
                      {result.readinessLevel === "good" && "Reach the Next Level"}
                      {result.readinessLevel === "excellent" && "Polish to Perfection"}
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      {result.readinessLevel === "not-ready" && "Your resume has critical issues that may cause rejection. AI can rewrite it to address these problems."}
                      {result.readinessLevel === "needs-work" && "Your resume shows potential. Let AI improve the weak areas while keeping what works."}
                      {result.readinessLevel === "good" && "Your resume is solid! Take it to the next level with AI-powered enhancements."}
                      {result.readinessLevel === "excellent" && "Your resume is excellent. Fine-tune it to perfection with AI optimization."}
                    </p>
                  </div>
                  <Button onClick={handleFixWithAI} variant="outline" className="shrink-0">
                    <WandSparkles className="h-4 w-4 mr-2" />
                    Fix with AI
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Tabs for detailed analysis */}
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

                  {/* Detailed Criteria Tab */}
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
                          {/* Sub-dimensions */}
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
                          {/* Overall feedback */}
                          <div className="bg-muted rounded-lg p-3">
                            <p className="text-sm">{criterion.feedback}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </TabsContent>

                  {/* Roadmap Tab */}
                  <TabsContent value="roadmap" className="space-y-6 mt-4">
                    {/* Immediate */}
                    <div>
                      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                        <Badge variant="destructive">Immediate</Badge>
                        Actions to take this week
                      </h3>
                      <div className="space-y-2">
                        {result.improvementRoadmap.filter(r => r.phase === "immediate").map((action, i) => (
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

                    {/* Short-term */}
                    <div>
                      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                        <Badge className="bg-yellow-500">Short-term</Badge>
                        Goals for this month
                      </h3>
                      <div className="space-y-2">
                        {result.improvementRoadmap.filter(r => r.phase === "short-term").map((action, i) => (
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

                    {/* Long-term */}
                    <div>
                      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                        <Badge variant="outline">Long-term</Badge>
                        Ongoing improvements
                      </h3>
                      <div className="space-y-2">
                        {result.improvementRoadmap.filter(r => r.phase === "long-term").map((action, i) => (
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
                  </TabsContent>

                  {/* Keywords Tab */}
                  <TabsContent value="keywords" className="space-y-6 mt-4">
                    <div className="grid md:grid-cols-2 gap-6">
                      {/* Matched Keywords */}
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
                          </div>
                          {result.keywordMatch.matched.length === 0 && (
                            <p className="text-sm text-muted-foreground">No keywords matched</p>
                          )}
                        </CardContent>
                      </Card>

                      {/* Missing Keywords */}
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
                          </div>
                          {result.keywordMatch.missing.length === 0 && (
                            <p className="text-sm text-muted-foreground">All keywords present!</p>
                          )}
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>

                  {/* Insights Tab */}
                  <TabsContent value="insights" className="space-y-6 mt-4">
                    {/* Competitive Advantages */}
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
                        </ul>
                        {result.competitiveAdvantage.length === 0 && (
                          <p className="text-sm text-muted-foreground">No specific advantages identified</p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Red Flags */}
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

                    {/* Summary */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Summary</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm text-muted-foreground">{result.summary}</p>
                      </CardContent>
                    </Card>

                    {/* Traditional lists */}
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

            {/* Final Conversion CTA */}
            <Card className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 border-green-500/20">
              <CardContent className="p-8 text-center">
                <WandSparkles className="h-12 w-12 text-green-600 mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-2">Get an AI-Optimized Resume</h3>
                <p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
                  Based on your evaluation, AI will generate a new resume that addresses all identified issues,
                  incorporates missing keywords, fixes red flags, and highlights your competitive advantages.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-6">
                  <div className="flex items-center gap-2 text-sm">
                    <Badge variant="outline" className="bg-red-500/10 text-red-700 dark:text-red-400">
                      Fixes {result.criteria.filter(c => c.score < 7).length} weak areas
                    </Badge>
                    <Badge variant="outline" className="bg-orange-500/10 text-orange-700 dark:text-orange-400">
                      Adds {result.keywordMatch?.missing.length || 0} missing keywords
                    </Badge>
                    {result.redFlags && result.redFlags.length > 0 && (
                      <Badge variant="outline" className="bg-red-500/10 text-red-700 dark:text-red-400">
                        Resolves {result.redFlags.length} critical issues
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <Button onClick={handleFixWithAI} size="lg" className="text-lg px-8">
                    <WandSparkles className="h-5 w-5 mr-2" />
                    Generate Optimized Resume
                    <ArrowRight className="h-5 w-5 ml-2" />
                  </Button>
                  <div className="text-sm text-muted-foreground">
                    <span className="line-through mr-2">{formatPrice(PRICING.individual.resume)}</span>
                    <span className="font-bold text-green-600 dark:text-green-400">{formatPrice(RESUME_AFTER_EVAL_PRICE)}</span>
                    <span className="ml-1">with 15% evaluation discount</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
