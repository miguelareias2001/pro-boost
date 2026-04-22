"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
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
import { ChevronDown, ChevronRight, Target } from "lucide-react"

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
  const [isExpanded, setIsExpanded] = useState(false)

  return (
    <div className="rounded-xl border bg-card">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center gap-3 p-6 text-left transition-colors hover:bg-accent/50 rounded-t-xl"
      >
        <Target className="h-5 w-5 text-muted-foreground shrink-0" />
        <span className="text-sm font-medium flex-1">
          Add job targeting (optional)
        </span>
        {isExpanded ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      <div
        className={cn(
          "overflow-hidden transition-all duration-300 ease-in-out",
          isExpanded ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <div className="p-6 pt-0 space-y-4">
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
            <Select
              value={seniority}
              onValueChange={onSeniorityChange}
              disabled={disabled}
            >
              <SelectTrigger id="seniority-level">
                <SelectValue placeholder="Select seniority level" />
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

          <div className="space-y-2">
            <Label htmlFor="job-description">Job Description (optional)</Label>
            <Textarea
              id="job-description"
              placeholder="Paste the job description for targeted optimization..."
              value={jobDescription}
              onChange={(e) => onJobDescriptionChange(e.target.value)}
              disabled={disabled}
              rows={5}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
