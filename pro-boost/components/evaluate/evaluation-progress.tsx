"use client"

import { useState, useEffect, useRef } from "react"
import { Brain } from "lucide-react"
import { ProgressBar } from "@/components/ui/progress-bar"

interface EvaluationProgressProps {
  isActive: boolean
}

const STATUS_MESSAGES = [
  "Reading your resume...",
  "Analyzing structure and formatting...",
  "Evaluating skills relevance...",
  "Scoring achievement impact...",
  "Checking ATS compatibility...",
  "Generating improvement insights...",
]

const STATUS_CYCLE_MS = 3000
const PROGRESS_INTERVAL_MS = 450
const PROGRESS_INCREMENT = 1
const MAX_PROGRESS = 90

export function EvaluationProgress({ isActive }: EvaluationProgressProps) {
  const [progress, setProgress] = useState(0)
  const [messageIndex, setMessageIndex] = useState(0)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const messageIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const elapsedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Reset state when activation changes
  useEffect(() => {
    if (!isActive) {
      setProgress(0)
      setMessageIndex(0)
      setElapsedSeconds(0)
      return
    }

    setProgress(10)

    // Gradual progress from 10 to 90
    progressIntervalRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= MAX_PROGRESS) return MAX_PROGRESS
        return prev + PROGRESS_INCREMENT
      })
    }, PROGRESS_INTERVAL_MS)

    // Cycle status messages
    messageIntervalRef.current = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % STATUS_MESSAGES.length)
    }, STATUS_CYCLE_MS)

    // Track elapsed seconds
    elapsedIntervalRef.current = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1)
    }, 1000)

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current)
      if (messageIntervalRef.current) clearInterval(messageIntervalRef.current)
      if (elapsedIntervalRef.current) clearInterval(elapsedIntervalRef.current)
    }
  }, [isActive])

  if (!isActive) return null

  return (
    <div className="animate-scaleIn rounded-2xl border bg-card p-8 md:p-12 shadow-xl max-w-lg mx-auto text-center">
      <ProgressBar value={progress} variant="default" animated className="mb-8" />

      <div className="flex justify-center mb-6">
        <Brain className="h-16 w-16 text-primary animate-pulse" />
      </div>

      <h2 className="text-xl font-display font-bold mb-3">
        Analyzing Your Resume
      </h2>

      <p
        key={messageIndex}
        className="text-muted-foreground mb-6 animate-fadeIn"
      >
        {STATUS_MESSAGES[messageIndex]}
      </p>

      <p className="text-3xl font-bold text-primary mb-6">
        {Math.round(progress)}%
      </p>

      {elapsedSeconds >= 120 ? (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          Taking longer than expected ({elapsedSeconds}s) — AI is retrying, please wait
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {elapsedSeconds > 0 ? `${elapsedSeconds}s elapsed · ` : ""}Usually 30–90s, up to 4 min on heavy load
        </p>
      )}
    </div>
  )
}
