"use client"

import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { TrendingUp, Shield, Target } from "lucide-react"
import { useEffect, useState } from "react"
import type { EnhancedEvaluateResumeResponse } from "@/lib/types"

interface ScoreOverviewProps {
  response: EnhancedEvaluateResumeResponse
}

export function ScoreOverview({ response }: ScoreOverviewProps) {
  const [animatedScore, setAnimatedScore] = useState(0)

  // Animate score on mount
  useEffect(() => {
    const duration = 1500
    const steps = 30
    const increment = response.overallScore / steps
    let current = 0

    const timer = setInterval(() => {
      current += increment
      if (current >= response.overallScore) {
        setAnimatedScore(response.overallScore)
        clearInterval(timer)
      } else {
        setAnimatedScore(Math.round(current))
      }
    }, duration / steps)

    return () => clearInterval(timer)
  }, [response.overallScore])

  const getReadinessColor = (level: string) => {
    switch (level) {
      case "excellent":
        return "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20"
      case "good":
        return "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20"
      case "needs-work":
        return "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20"
      case "not-ready":
        return "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20"
      default:
        return "bg-gray-500/10 text-gray-700 dark:text-gray-400"
    }
  }

  const getReadinessLabel = (level: string) => {
    switch (level) {
      case "excellent":
        return "Excellent"
      case "good":
        return "Good"
      case "needs-work":
        return "Needs Work"
      case "not-ready":
        return "Not Ready"
      default:
        return "Unknown"
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 86) return "text-blue-600 dark:text-blue-400"
    if (score >= 71) return "text-green-600 dark:text-green-400"
    if (score >= 51) return "text-yellow-600 dark:text-yellow-400"
    return "text-red-600 dark:text-red-400"
  }

  const getProgressColor = (score: number) => {
    if (score >= 86) return "bg-blue-500"
    if (score >= 71) return "bg-green-500"
    if (score >= 51) return "bg-yellow-500"
    return "bg-red-500"
  }

  function getAtsDescription(score: number): string {
    if (score >= 80) return "Excellent ATS compatibility"
    if (score >= 60) return "Good ATS compatibility"
    return "Needs ATS optimization"
  }

  function getRoleAlignmentDescription(score: number): string {
    if (score >= 80) return "Excellent match for target role"
    if (score >= 60) return "Good alignment with target role"
    return "Consider tailoring for this role"
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Overall Score */}
      <Card className="p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-500/10 to-transparent rounded-bl-full" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">Overall Score</span>
          </div>
          <div className="flex items-center justify-center my-6">
            <div
              className="relative"
              role="progressbar"
              aria-valuenow={response.overallScore}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Overall resume score"
            >
              <svg className="w-32 h-32 transform -rotate-90" aria-hidden="true">
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  fill="none"
                  stroke="hsl(var(--border))"
                  strokeWidth="8"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeDasharray={`${2 * Math.PI * 56}`}
                  strokeDashoffset={`${2 * Math.PI * 56 * (1 - animatedScore / 100)}`}
                  strokeLinecap="round"
                  className={getScoreColor(animatedScore)}
                  style={{
                    transition: "stroke-dashoffset 1s ease-out",
                  }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                <span className={`text-3xl font-bold ${getScoreColor(animatedScore)}`}>
                  {animatedScore}
                </span>
              </div>
              <span className="sr-only">
                {response.overallScore} out of 100, {getReadinessLabel(response.readinessLevel)}
              </span>
            </div>
          </div>
          <div className="text-center">
            <Badge className={getReadinessColor(response.readinessLevel)} variant="outline">
              {getReadinessLabel(response.readinessLevel)}
            </Badge>
          </div>
        </div>
      </Card>

      {/* ATS Score */}
      <Card className="p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-green-500/10 to-transparent rounded-bl-full" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-5 h-5 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">ATS Score</span>
          </div>
          <div className="flex items-center justify-center my-6">
            <div
              className="relative"
              role="progressbar"
              aria-valuenow={response.atsScore}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="ATS compatibility score"
            >
              <svg className="w-32 h-32 transform -rotate-90" aria-hidden="true">
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  fill="none"
                  stroke="hsl(var(--border))"
                  strokeWidth="8"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeDasharray={`${2 * Math.PI * 56}`}
                  strokeDashoffset={`${2 * Math.PI * 56 * (1 - response.atsScore / 100)}`}
                  strokeLinecap="round"
                  className="text-green-600 dark:text-green-400"
                  style={{
                    transition: "stroke-dashoffset 1s ease-out",
                  }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                <span className="text-3xl font-bold text-green-600 dark:text-green-400">
                  {response.atsScore}
                </span>
              </div>
              <span className="sr-only">
                {response.atsScore} out of 100, {getAtsDescription(response.atsScore)}
              </span>
            </div>
          </div>
          <div className="text-center">
            <Progress value={response.atsScore} className="h-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {getAtsDescription(response.atsScore)}
            </p>
          </div>
        </div>
      </Card>

      {/* Role Alignment (if available) */}
      {response.roleAlignment !== undefined ? (
        <Card className="p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-purple-500/10 to-transparent rounded-bl-full" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-5 h-5 text-muted-foreground" />
              <span className="text-sm font-medium text-muted-foreground">Role Alignment</span>
            </div>
            <div className="flex items-center justify-center my-6">
              <div
                className="relative"
                role="progressbar"
                aria-valuenow={response.roleAlignment}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Role alignment score"
              >
                <svg className="w-32 h-32 transform -rotate-90" aria-hidden="true">
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    fill="none"
                    stroke="hsl(var(--border))"
                    strokeWidth="8"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r="56"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    strokeDasharray={`${2 * Math.PI * 56}`}
                    strokeDashoffset={`${2 * Math.PI * 56 * (1 - response.roleAlignment / 100)}`}
                    strokeLinecap="round"
                    className="text-purple-600 dark:text-purple-400"
                    style={{
                      transition: "stroke-dashoffset 1s ease-out",
                    }}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                  <span className="text-3xl font-bold text-purple-600 dark:text-purple-400">
                    {response.roleAlignment}
                  </span>
                </div>
                <span className="sr-only">
                  {response.roleAlignment} out of 100, {getRoleAlignmentDescription(response.roleAlignment)}
                </span>
              </div>
            </div>
            <div className="text-center">
              <Progress value={response.roleAlignment} className="h-2" />
              <p className="text-xs text-muted-foreground mt-2">
                {getRoleAlignmentDescription(response.roleAlignment)}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        // Placeholder card when no role alignment
        <Card className="p-6 flex items-center justify-center">
          <div className="text-center text-muted-foreground">
            <Target className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Provide a job description to see role alignment</p>
          </div>
        </Card>
      )}
    </div>
  )
}
