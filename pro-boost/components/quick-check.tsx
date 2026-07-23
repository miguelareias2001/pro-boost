"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2, Sparkles, ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"
import type { QuickCheckResult } from "@/lib/quick-check/score"
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates"

interface QuickCheckProps {
	/** Hide the "paste job description" field (default: shown) */
	showJobDescription?: boolean
}

function scoreColor(score: number): string {
	if (score >= 75) return "text-emerald-600 dark:text-emerald-400"
	if (score >= 50) return "text-amber-600 dark:text-amber-400"
	return "text-red-600 dark:text-red-400"
}

function scoreLabel(score: number): string {
	if (score >= 75) return "Strong base — let's push it to 90+"
	if (score >= 50) return "Decent start, clear room to improve"
	return "Needs work before you apply"
}

export function QuickCheck({ showJobDescription = true }: QuickCheckProps) {
	const [resumeText, setResumeText] = useState("")
	const [jobDescription, setJobDescription] = useState("")
	const [loading, setLoading] = useState(false)
	const [result, setResult] = useState<QuickCheckResult | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [csrfToken, setCsrfToken] = useState<string | null>(null)

	useEffect(() => {
		fetch("/api/csrf-token")
			.then((res) => res.json())
			.then((data) => setCsrfToken(data.token))
			.catch(() => {})
	}, [])

	const handleCheck = async () => {
		setLoading(true)
		setError(null)
		setResult(null)

		try {
			const res = await fetch("/api/quick-check", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					...(csrfToken && { "x-csrf-token": csrfToken }),
				},
				body: JSON.stringify({ resumeText, jobDescription: jobDescription || undefined }),
			})

			const data = await res.json()

			if (res.status === 429) {
				setError(data.error || "Daily free-check limit reached. Try again tomorrow.")
				toast.error("Limit reached", { description: "Get the full AI report with credits." })
				return
			}
			if (!res.ok) {
				setError(data.error || "Could not analyze your resume.")
				toast.error("Quick-Check failed", { description: data.error || "Try again." })
				return
			}

			setResult(data as QuickCheckResult)
		} catch {
			setError("Network error. Please try again.")
		} finally {
			setLoading(false)
		}
	}

	return (
		<Card className="border-purple-200 dark:border-purple-800 bg-gradient-to-br from-purple-50/50 to-blue-50/50 dark:from-purple-900/10 dark:to-blue-900/10">
			<CardContent className="p-6 space-y-4">
				<div className="flex items-center gap-2">
					<Sparkles className="h-5 w-5 text-purple-600" />
					<h3 className="font-semibold text-lg">Free Resume Quick-Check</h3>
					<span className="ml-auto text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 font-medium">
						Free · No sign-up
					</span>
				</div>

				<p className="text-sm text-muted-foreground">
					Paste your resume below for an instant score and your top 3 weaknesses — no card needed.
				</p>

				<textarea
					value={resumeText}
					onChange={(e) => setResumeText(e.target.value)}
					placeholder="Paste your resume text here..."
					rows={6}
					className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500 resize-y"
					aria-label="Your resume text"
				/>

				{showJobDescription && (
					<details className="text-sm">
						<summary className="cursor-pointer text-muted-foreground hover:text-foreground">
							Have a job description? Add it for a keyword match (optional)
						</summary>
						<textarea
							value={jobDescription}
							onChange={(e) => setJobDescription(e.target.value)}
							placeholder="Paste the job description..."
							rows={4}
							className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500 resize-y"
							aria-label="Job description (optional)"
						/>
					</details>
				)}

				<Button
					onClick={handleCheck}
					disabled={loading || resumeText.trim().length < 100 || !csrfToken}
					className="w-full gap-2"
					size="lg"
				>
					{loading ? (
						<>
							<Loader2 className="h-4 w-4 animate-spin" />
							Analyzing...
						</>
					) : (
						<>
							<Sparkles className="h-4 w-4" />
							Get my free score
						</>
					)}
				</Button>

				{error && (
					<div className="flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
						<AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
						<span>{error}</span>
					</div>
				)}

				{result && (
					<div className="space-y-4 animate-fadeIn">
						{/* Score */}
						<div className="flex items-center gap-4 rounded-lg border bg-background p-4">
							<div className="text-center shrink-0">
								<div className={`text-4xl font-bold ${scoreColor(result.score)}`}>
									{result.score}
								</div>
								<div className="text-xs text-muted-foreground">/ 100</div>
							</div>
							<div className="flex-1">
								<p className="font-medium text-sm">{scoreLabel(result.score)}</p>
								<p className="text-xs text-muted-foreground mt-0.5">
									{result.wordCount} words
									{result.jdMatch
										? ` · ${result.jdMatch.matched}/${result.jdMatch.total} JD keywords matched`
										: ""}
								</p>
							</div>
						</div>

						{/* Top weaknesses */}
						{result.topWeaknesses.length > 0 && (
							<div className="space-y-2">
								<p className="text-sm font-medium">Top areas to improve:</p>
								{result.topWeaknesses.map((w) => (
									<div
										key={w.id}
										className="flex items-start gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2"
									>
						<AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-500" />
										<div className="flex-1">
											<p className="text-sm font-medium">
												{w.label} <span className={`font-bold ${scoreColor(w.score)}`}>{w.score}</span>
											</p>
											<p className="text-xs text-muted-foreground">{w.detail}</p>
										</div>
									</div>
								))}
							</div>
						)}

						{result.topWeaknesses.length === 0 && (
							<div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200">
								<CheckCircle2 className="h-4 w-4 shrink-0" />
								Great base! The full AI report finds deeper gains the quick-check can&apos;t.
							</div>
						)}

						{/* Upsell — the whole point of the free tier */}
						<div className="rounded-lg border-2 border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-purple-900/20 p-4 space-y-3">
							<p className="text-sm font-semibold">
								Get the full AI report: all {CRITERIA_COUNT} criteria scored, keyword gap analysis, and an ATS-optimized rewrite.
							</p>
							<Button asChild className="w-full gap-2" size="lg">
								<Link href="/pricing">
									<Sparkles className="h-4 w-4" />
									Get full report from €1.49
									<ArrowRight className="h-4 w-4" />
								</Link>
							</Button>
						</div>
					</div>
				)}

				<p className="text-xs text-center text-muted-foreground">
					Free instant check · The paid report uses AI for deeper, role-specific analysis.
				</p>
			</CardContent>
		</Card>
	)
}
