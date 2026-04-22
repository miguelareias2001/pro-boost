"use client"

import { useState, useRef, useCallback } from "react"
import { cn } from "@/lib/utils"
import { Upload, FileText, CheckCircle2, Type } from "lucide-react"

type InputMode = "paste" | "upload"

interface ResumeInputProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

export function ResumeInput({ value, onChange, disabled }: ResumeInputProps) {
  const [mode, setMode] = useState<InputMode>("paste")
  const [fileName, setFileName] = useState<string | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const MIN_CHARS = 50

  const handleFileExtract = useCallback(
    (file: File) => {
      if (file.type !== "application/pdf") return

      const reader = new FileReader()
      reader.onload = (event) => {
        const text = event.target?.result
        if (typeof text === "string") {
          onChange(text)
          setFileName(file.name)
        }
      }
      reader.readAsText(file)
    },
    [onChange]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      setIsDragOver(false)
      const file = e.dataTransfer.files[0]
      if (file) handleFileExtract(file)
    },
    [handleFileExtract]
  )

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false)
  }, [])

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) handleFileExtract(file)
    },
    [handleFileExtract]
  )

  const switchMode = (newMode: InputMode) => {
    if (disabled) return
    setMode(newMode)
    setFileName(null)
  }

  return (
    <div className="space-y-3">
      {/* Mode toggle */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => switchMode("paste")}
          disabled={disabled}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
            mode === "paste"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            disabled && "opacity-50 cursor-not-allowed"
          )}
        >
          <Type className="h-4 w-4" />
          Paste Text
        </button>
        <button
          type="button"
          onClick={() => switchMode("upload")}
          disabled={disabled}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
            mode === "upload"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            disabled && "opacity-50 cursor-not-allowed"
          )}
        >
          <Upload className="h-4 w-4" />
          Upload PDF
        </button>
      </div>

      {/* Paste mode */}
      {mode === "paste" && (
        <div className="animate-fadeIn space-y-2">
          <label className="text-sm font-medium text-foreground">Your Resume</label>
          <div
            className={cn(
              "min-h-[200px] rounded-lg border border-border bg-background p-4",
              "focus-within:ring-2 focus-within:ring-primary/20 resize-y",
              disabled && "opacity-50"
            )}
          >
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              placeholder="Paste your resume text here..."
              className="w-full h-full min-h-[180px] bg-transparent font-mono text-sm outline-none resize-y disabled:cursor-not-allowed"
            />
          </div>
          <div className="flex items-center justify-between">
            {value.length > 0 && value.length < MIN_CHARS ? (
              <span className="text-xs text-amber-600 dark:text-amber-400">
                Minimum {MIN_CHARS} characters required
              </span>
            ) : (
              <span />
            )}
            <span className="text-xs text-muted-foreground">
              {value.length} characters
            </span>
          </div>
        </div>
      )}

      {/* Upload mode */}
      {mode === "upload" && (
        <div className="animate-fadeIn">
          {fileName ? (
            <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{fileName}</p>
                <p className="text-xs text-muted-foreground">
                  {value.length} characters extracted
                </p>
              </div>
            </div>
          ) : (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "border-2 border-dashed rounded-lg p-12 text-center cursor-pointer transition-colors",
                isDragOver
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50 hover:bg-accent/50",
                disabled && "opacity-50 cursor-not-allowed"
              )}
            >
              <Upload className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm font-medium text-foreground">
                Drag & drop your PDF or click to browse
              </p>
              <p className="text-xs text-muted-foreground mt-1">Supports PDF files</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                onChange={handleFileChange}
                disabled={disabled}
                className="hidden"
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
