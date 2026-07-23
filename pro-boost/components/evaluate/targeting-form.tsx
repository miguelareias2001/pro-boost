"use client"

import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Target, Zap } from "lucide-react"

interface TargetingFormProps {
  jobDescription: string
  onJobDescriptionChange: (value: string) => void
  targetRole: string
  onTargetRoleChange: (value: string) => void
  seniority: string
  onSeniorityChange: (value: string) => void
  disabled?: boolean
}

const SENIORITY_OPTIONS = [
  { value: "entry", label: "Entry-level" },
  { value: "mid", label: "Mid-level" },
  { value: "senior", label: "Senior" },
  { value: "lead", label: "Lead" },
  { value: "principal", label: "Principal" },
  { value: "executive", label: "Executive" },
  { value: "not-specified", label: "Not specified" },
]

export function TargetingForm({
  jobDescription,
  onJobDescriptionChange,
  targetRole,
  onTargetRoleChange,
  seniority,
  onSeniorityChange,
  disabled,
}: TargetingFormProps) {
  return (
    <div className="rounded-xl border border-purple-500/25 bg-gradient-to-br from-purple-500/5 to-blue-500/5 p-6">
      <div className="flex items-center gap-2 mb-1">
        <Target className="h-5 w-5 text-purple-600 dark:text-purple-400" />
        <h2 className="font-semibold text-foreground">Target Job</h2>
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-purple-700 dark:text-purple-400 bg-purple-100 dark:bg-purple-900/30 px-2 py-0.5 rounded-full">
          <Zap className="h-3 w-3" />
          Required
        </span>
      </div>
      <p className="text-sm text-muted-foreground mb-5">
        Paste the job description of the role you&apos;re applying to — the evaluation and tailored resume are anchored to it.
      </p>

      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="target-role">Target Role</Label>
            <Input
              id="target-role"
              placeholder="e.g., Senior Frontend Developer"
              value={targetRole}
              onChange={(e) => onTargetRoleChange(e.target.value)}
              disabled={disabled}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="seniority-level">Seniority Level</Label>
            <Select value={seniority} onValueChange={onSeniorityChange} disabled={disabled}>
              <SelectTrigger id="seniority-level">
                <SelectValue placeholder="Select seniority" />
              </SelectTrigger>
              <SelectContent>
                {SENIORITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="job-description">
            Job Description{" "}
            <span className="font-normal text-muted-foreground">(required)</span>
          </Label>
          <Textarea
            id="job-description"
            placeholder="Paste the full job description here — we'll extract required keywords and score your resume against the exact role requirements..."
            value={jobDescription}
            onChange={(e) => onJobDescriptionChange(e.target.value)}
            disabled={disabled}
            rows={6}
            className="resize-y"
          />
          {jobDescription.trim() ? (
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              Keyword matching enabled — results will show which job keywords your resume matches and which are missing.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Required — the evaluation won&apos;t run without a job description.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
