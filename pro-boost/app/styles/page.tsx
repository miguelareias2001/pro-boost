"use client"

import React, { useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import type { DocumentType, StyleType } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Check, Palette } from "lucide-react"

// Style configuration and palette per style
const STYLE_META: Record<StyleType, { name: string; primary: string; secondary: string; accent: string; bg: string; }> = {
  modern: { name: "Modern", primary: "#3B82F6", secondary: "#2563EB", accent: "#93C5FD", bg: "#F8FAFF" },
  classic: { name: "Classic", primary: "#1F2937", secondary: "#111827", accent: "#4B5563", bg: "#F9FAFB" },
  creative: { name: "Creative", primary: "#7C3AED", secondary: "#A855F7", accent: "#E9D5FF", bg: "#FAF5FF" },
  minimal: { name: "Minimal", primary: "#111111", secondary: "#6B7280", accent: "#D1D5DB", bg: "#FFFFFF" },
  corporate: { name: "Corporate", primary: "#1E3A8A", secondary: "#3730A3", accent: "#A5B4FC", bg: "#F8FAFC" },
  vibrant: { name: "Vibrant", primary: "#DC2626", secondary: "#EA580C", accent: "#FCA5A5", bg: "#FFF7ED" },
}

const MAX_STYLES = 3

// Mini previews for each document type to make styles feel realistic
function ResumePreview({ primary, secondary, accent, bg, serif = false }: { primary: string; secondary: string; accent: string; bg: string; serif?: boolean }) {
  return (
    <div className={cn("rounded-lg border shadow-sm overflow-hidden w-full", serif ? "font-serif" : "font-sans")} style={{ backgroundColor: bg }}>
      <div className="h-4" style={{ background: `linear-gradient(90deg, ${primary}, ${secondary})` }} />
      <div className="p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div className="h-3 w-24 rounded" style={{ backgroundColor: primary, opacity: 0.9 }} />
          <div className="h-2 w-16 rounded" style={{ backgroundColor: accent }} />
        </div>
        <div className="flex gap-2">
          <div className="h-16 w-16 rounded-md" style={{ backgroundColor: accent, opacity: 0.4 }} />
          <div className="flex-1 space-y-2">
            <div className="h-2.5 w-4/5 rounded" style={{ backgroundColor: secondary, opacity: 0.25 }} />
            <div className="h-2.5 w-3/5 rounded" style={{ backgroundColor: secondary, opacity: 0.2 }} />
            <div className="h-2 w-full rounded" style={{ backgroundColor: secondary, opacity: 0.12 }} />
            <div className="h-2 w-11/12 rounded" style={{ backgroundColor: secondary, opacity: 0.12 }} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1">
              <div className="h-2 w-1/2 rounded" style={{ backgroundColor: primary, opacity: 0.7 }} />
              <div className="h-2 w-full rounded" style={{ backgroundColor: secondary, opacity: 0.12 }} />
              <div className="h-2 w-10/12 rounded" style={{ backgroundColor: secondary, opacity: 0.12 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function BusinessCardPreview({ primary, secondary, accent, serif = false }: { primary: string; secondary: string; accent: string; serif?: boolean }) {
  return (
    <div className={cn("rounded-xl border shadow-sm w-full aspect-[16/9] p-4 flex flex-col justify-between", serif ? "font-serif" : "font-sans")}
      style={{ background: `linear-gradient(135deg, ${accent}22, #ffffff)` }}>
      <div className="flex items-center justify-between">
        <div className="h-2.5 w-24 rounded" style={{ backgroundColor: primary }} />
        <div className="h-6 w-6 rounded-full" style={{ backgroundColor: secondary, opacity: 0.9 }} />
      </div>
      <div className="space-y-1">
        <div className="h-2 w-1/2 rounded" style={{ backgroundColor: secondary, opacity: 0.7 }} />
        <div className="h-2 w-1/3 rounded" style={{ backgroundColor: secondary, opacity: 0.5 }} />
        <div className="flex gap-2 pt-1">
          <div className="h-2 w-12 rounded" style={{ backgroundColor: primary, opacity: 0.9 }} />
          <div className="h-2 w-16 rounded" style={{ backgroundColor: secondary, opacity: 0.6 }} />
        </div>
      </div>
    </div>
  )
}

function EmailSignaturePreview({ primary, secondary, accent, serif = false }: { primary: string; secondary: string; accent: string; serif?: boolean }) {
  return (
    <div className={cn("rounded-lg border shadow-sm w-full p-3 flex items-center", serif ? "font-serif" : "font-sans")}>
      <div className="h-10 w-10 rounded-full" style={{ background: `radial-gradient(circle at 30% 30%, ${accent}, ${primary})` }} />
      <div className="flex-1 space-y-1">
        <div className="h-2.5 w-16 rounded" style={{ backgroundColor: primary }} />
        <div className="h-2 w-12 rounded" style={{ backgroundColor: secondary, opacity: 0.5 }} />
        <div className="flex gap-2 pt-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-2 w-3 rounded" style={{ backgroundColor: accent, opacity: 0.8 }} />
          ))}
        </div>
      </div>
    </div>
  )
}

function StyleCard({ styleKey, selected, onToggle }: { styleKey: StyleType; selected: boolean; onToggle: () => void }) {
  const meta = STYLE_META[styleKey]
  const serif = styleKey === "classic"

  return (
    <Card
      className={cn(
        "relative overflow-hidden cursor-pointer transition-all hover:shadow-lg",
        selected ? "ring-2 ring-offset-2 ring-blue-600" : ""
      )}
      onClick={onToggle}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <Palette className="h-4 w-4" />
            </span>
            {meta.name}
          </CardTitle>
          {selected ? (
            <Badge className="bg-green-600 hover:bg-green-600">Selected</Badge>
          ) : (
            <Badge variant="secondary">Preview</Badge>
          )}
        </div>
        <CardDescription className="mt-1">Resume, Business Card, and Email Signature</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <div className="text-[10px] mb-1 text-gray-500">Resume</div>
            <ResumePreview primary={meta.primary} secondary={meta.secondary} accent={meta.accent} bg={meta.bg} serif={serif} />
          </div>
          <div>
            <div className="text-[10px] mb-1 text-gray-500">Business Card</div>
            <BusinessCardPreview primary={meta.primary} secondary={meta.secondary} accent={meta.accent} serif={serif} />
          </div>
          <div>
            <div className="text-[10px] mb-1 text-gray-500">Email Signature</div>
            <EmailSignaturePreview primary={meta.primary} secondary={meta.secondary} accent={meta.accent} serif={serif} />
          </div>
        </div>
      </CardContent>

      {/* Selection overlay */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-blue-600/0 transition-colors",
          selected && "bg-blue-600/5"
        )}
      />
      <div className={cn(
        "pointer-events-none absolute right-3 top-3 grid place-items-center rounded-full border bg-white shadow-sm transition-all",
        selected ? "border-green-600 text-green-600" : "border-gray-300 text-gray-400"
      )}>
        <Check className="h-4 w-4 m-1" />
      </div>
    </Card>
  )
}

export default function StylesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedTypes = (searchParams.getAll("types") as DocumentType[]) || []

  const [selectedStyles, setSelectedStyles] = useState<StyleType[]>([])

  // Load from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("selectedStyles")
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as StyleType[]
        setSelectedStyles(parsed.slice(0, MAX_STYLES))
      } catch {}
    }
  }, [])

  const allStyles = useMemo(() => Object.keys(STYLE_META) as StyleType[], [])
  const allSelected = selectedStyles.length === MAX_STYLES
  const noneSelected = selectedStyles.length === 0

  const toggleStyle = (style: StyleType) => {
    setSelectedStyles((prev) => {
      if (prev.includes(style)) return prev.filter((s) => s !== style)
      if (prev.length >= MAX_STYLES) return prev
      return [...prev, style]
    })
  }

  const toggleAll = () => {
    setSelectedStyles((prev) => (prev.length === MAX_STYLES ? [] : allStyles.slice(0, MAX_STYLES)))
  }

  const handleContinue = () => {
    if (noneSelected) return
    localStorage.setItem("selectedStyles", JSON.stringify(selectedStyles))

    const params = new URLSearchParams()
    selectedTypes.forEach((t) => params.append("types", t))

    // Preserve fromEvaluation parameter if present
    const fromEval = searchParams.get("fromEvaluation")
    if (fromEval === "true") {
      params.set("fromEvaluation", "true")
    }

    router.push(`/checkout?${params.toString()}`)
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Choose your styles</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Pick one or more styles. We’ll generate one optimized version per selected style.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={toggleAll}>
              {allSelected ? "Clear all" : "Select all"}
            </Button>
            <Button onClick={handleContinue} disabled={noneSelected}>
              Continue {noneSelected ? "" : `(${selectedStyles.length})`}
            </Button>
          </div>
        </div>

        {/* Grid of style cards */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {allStyles.map((key) => (
            <StyleCard key={key} styleKey={key} selected={selectedStyles.includes(key)} onToggle={() => toggleStyle(key)} />
          ))}
        </div>

        {/* Footer info */}
        <div className="mt-8 text-xs text-gray-500 dark:text-gray-400">
          <div className="flex flex-wrap items-center gap-3">
            <span>Selected documents:</span>
            {selectedTypes.length > 0 ? (
              selectedTypes.map((t) => (
                <Badge key={t} variant="outline" className="text-xs">
                  {t.replace("-", " ")}
                </Badge>
              ))
            ) : (
              <span className="italic">None selected</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
