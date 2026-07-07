"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { cn } from "@/lib/utils"
import { Upload, CheckCircle2, Type, Linkedin } from "lucide-react"

type InputMode = "paste" | "upload" | "linkedin"

interface ResumeInputProps {
  value: string
  onChange: (value: string) => void
  onFileSelect?: (file: File | null) => void
  disabled?: boolean
  /** Increment to force-switch the input into paste mode (e.g. after an OCR error).
   *  Changing the value re-runs the switch effect — a plain boolean toggle only
   *  fires once, leaving every other click a no-op. */
  forcePasteNonce?: number
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB
const ACCEPTED_TYPES = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]

export function ResumeInput({ value, onChange, onFileSelect, disabled, forcePasteNonce }: ResumeInputProps) {
  const [mode, setMode] = useState<InputMode>("paste")
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileSize, setFileSize] = useState<number>(0)
  const [fileError, setFileError] = useState<string | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (forcePasteNonce && forcePasteNonce > 0) {
      setMode("paste")
      clearFile()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forcePasteNonce])

  const MIN_CHARS = 50

  const handleFileSelect = useCallback(
    (file: File) => {
      setFileError(null)

      if (!ACCEPTED_TYPES.includes(file.type) && !file.name.match(/\.(pdf|docx)$/i)) {
        setFileError("Please upload a PDF or DOCX file")
        return
      }

      if (file.size > MAX_FILE_SIZE) {
        setFileError("File is too large. Maximum size is 10 MB")
        return
      }

      setFileName(file.name)
      setFileSize(file.size)

      if (onFileSelect) {
        onFileSelect(file)
      }

      onChange("")
    },
    [onChange, onFileSelect]
  )

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      setIsDragOver(false)
      const file = e.dataTransfer.files[0]
      if (file) handleFileSelect(file)
    },
    [handleFileSelect]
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
      if (file) handleFileSelect(file)
    },
    [handleFileSelect]
  )

  const clearFile = useCallback(() => {
    setFileName(null)
    setFileSize(0)
    setFileError(null)
    if (onFileSelect) onFileSelect(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }, [onFileSelect])

  const switchMode = (newMode: InputMode) => {
    if (disabled) return
    setMode(newMode)
    clearFile()
  }

  return (
    <div className="space-y-3">
      {/* GDPR Art. 9 notice */}
      <p className="text-xs text-muted-foreground bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-md px-3 py-2">
        <strong>Privacy note:</strong> Avoid including sensitive personal information (health conditions,
        disability, religion, political opinions) in your resume — it is not required for evaluation and
        is rarely relevant to employers.
      </p>
      {/* Mode toggle */}
      <div className="flex gap-2 flex-wrap">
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
          Upload File
        </button>
        <button
          type="button"
          onClick={() => switchMode("linkedin")}
          disabled={disabled}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
            mode === "linkedin"
              ? "bg-[#0077B5] text-white"
              : "border border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            disabled && "opacity-50 cursor-not-allowed"
          )}
        >
          <Linkedin className="h-4 w-4" />
          LinkedIn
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

      {/* LinkedIn mode */}
      {mode === "linkedin" && (
        <div className="animate-fadeIn space-y-2">
          <label className="text-sm font-medium text-foreground">LinkedIn Profile Text</label>
          <div
            className={cn(
              "min-h-[200px] rounded-lg border border-[#0077B5]/30 bg-background p-4",
              "focus-within:ring-2 focus-within:ring-[#0077B5]/20 resize-y",
              disabled && "opacity-50"
            )}
          >
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              placeholder="Paste your LinkedIn profile text here...&#10;&#10;How to get it:&#10;1. Open your LinkedIn profile&#10;2. Select all text (Ctrl+A / Cmd+A) and copy&#10;3. Or go to More → Save to PDF, then copy from the PDF"
              className="w-full h-full min-h-[180px] bg-transparent text-sm outline-none resize-y disabled:cursor-not-allowed"
            />
          </div>
          <div className="flex items-center justify-between">
            {value.length > 0 && value.length < MIN_CHARS ? (
              <span className="text-xs text-amber-600 dark:text-amber-400">
                Minimum {MIN_CHARS} characters required
              </span>
            ) : value.length > 0 ? (
              <span className="text-xs text-emerald-700 dark:text-emerald-400">
                LinkedIn content detected — we&apos;ll extract your experience and skills automatically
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
                  {formatFileSize(fileSize)} · Content will be extracted during evaluation
                </p>
              </div>
              {!disabled && (
                <button
                  type="button"
                  onClick={clearFile}
                  className="text-xs text-muted-foreground hover:text-foreground underline"
                >
                  Remove
                </button>
              )}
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
                Drag & drop your resume or click to browse
              </p>
              <p className="text-xs text-muted-foreground mt-1">Supports PDF and DOCX files (max 10 MB)</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx"
                onChange={handleFileChange}
                disabled={disabled}
                className="hidden"
              />
            </div>
          )}
          {fileError && (
            <p className="text-xs text-destructive mt-2">{fileError}</p>
          )}
        </div>
      )}
    </div>
  )
}
