"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { TrendingUp, Shield, Target } from "lucide-react"

interface ResultsOverviewProps {
  overallScore: number
  atsScore?: number
  roleAlignment?: number
  readinessLevel: string
}

interface ScoreCircleProps {
  score: number
  label: string
  icon: React.ReactNode
  colorClass: string
  subtitle?: string
}

const RADIUS = 56
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function ScoreCircle({ score, label, icon, colorClass, subtitle }: ScoreCircleProps) {
  const [animatedScore, setAnimatedScore] = useState(0)
  const [animatedOffset, setAnimatedOffset] = useState(CIRCUMFERENCE)

  useEffect(() => {
    const duration = 1500
    const steps = 30
    const scoreIncrement = score / steps
    const offsetIncrement = CIRCUMFERENCE * (score / 100) / steps
    let currentScore = 0
    let currentOffset = 0

    const timer = setInterval(() => {
      currentScore += scoreIncrement
      currentOffset += offsetIncrement

      if (currentScore >= score) {
        setAnimatedScore(score)
        setAnimatedOffset(CIRCUMFERENCE * (1 - score / 100))
        clearInterval(timer)
      } else {
        setAnimatedScore(Math.round(currentScore))
        setAnimatedOffset(CIRCUMFERENCE - currentOffset)
      }
    }, duration / steps)

    return () => clearInterval(timer)
  }, [score])

  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-2 mb-4">
        {icon}
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
      </div>
      <div
        className="relative"
        role="progressbar"
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${label}: ${score} out of 100`}
      >
        <svg className="w-32 h-32 transform -rotate-90" aria-hidden="true">
          <circle
            cx="64"
            cy="64"
            r={RADIUS}
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth="8"
          />
          <circle
            cx="64"
            cy="64"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            strokeDasharray={`${CIRCUMFERENCE}`}
            strokeDashoffset={`${animatedOffset}`}
            strokeLinecap="round"
            className={colorClass}
            style={{ transition: "stroke-dashoffset 1s ease-out" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <span className={cn("text-3xl font-bold", colorClass)}>
            {animatedScore}
          </span>
        </div>
      </div>
      {subtitle && (
        <p className="text-xs text-muted-foreground mt-2 text-center">{subtitle}</p>
      )}
    </div>
  )
}

function getReadinessBadge(score: number): { label: string; className: string } {
  if (score >= 80) return { label: "Excellent", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" }
  if (score >= 60) return { label: "Good", className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" }
  return { label: "Needs Work", className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" }
}

function getScoreColor(score: number): string {
  if (score >= 80) return "text-emerald-600 dark:text-emerald-400"
  if (score >= 60) return "text-amber-600 dark:text-amber-400"
  return "text-red-600 dark:text-red-400"
}

function getAtsDescription(score: number): string {
  if (score >= 80) return "Excellent ATS compatibility"
  if (score >= 60) return "Good ATS compatibility"
  return "Needs ATS optimization"
}

function getAlignmentDescription(score: number): string {
  if (score >= 80) return "Excellent role match"
  if (score >= 60) return "Good role alignment"
  return "Consider tailoring"
}

export function ResultsOverview({
  overallScore,
  atsScore,
  roleAlignment,
  readinessLevel,
}: ResultsOverviewProps) {
  const badge = getReadinessBadge(overallScore)

  return (
    <div className="rounded-xl border bg-card p-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        {/* ATS Score — left */}
        <div className="flex justify-center">
          {atsScore !== undefined ? (
            <ScoreCircle
              score={atsScore}
              label="ATS Score"
              icon={<Shield className="w-5 h-5 text-muted-foreground" />}
              colorClass="text-emerald-600 dark:text-emerald-400"
              subtitle={getAtsDescription(atsScore)}
            />
          ) : (
            <div className="flex flex-col items-center text-muted-foreground py-8">
              <Shield className="w-12 h-12 mb-2 opacity-50" />
              <p className="text-sm">ATS Score</p>
            </div>
          )}
        </div>

        {/* Overall Score — center */}
        <div className="flex flex-col items-center">
          <ScoreCircle
            score={overallScore}
            label="Overall Score"
            icon={<TrendingUp className="w-5 h-5 text-muted-foreground" />}
            colorClass={getScoreColor(overallScore)}
          />
          <div className="mt-4">
            <span
              className={cn(
                "inline-flex items-center px-3 py-1 rounded-full text-xs font-medium",
                badge.className
              )}
            >
              {badge.label}
            </span>
          </div>
        </div>

        {/* Role Alignment — right */}
        <div className="flex justify-center">
          {roleAlignment !== undefined ? (
            <ScoreCircle
              score={roleAlignment}
              label="Role Alignment"
              icon={<Target className="w-5 h-5 text-muted-foreground" />}
              colorClass="text-purple-600 dark:text-purple-400"
              subtitle={getAlignmentDescription(roleAlignment)}
            />
          ) : (
            <div className="flex flex-col items-center text-muted-foreground py-8">
              <Target className="w-12 h-12 mb-2 opacity-50" />
              <p className="text-sm">Provide a job description to see role alignment</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
