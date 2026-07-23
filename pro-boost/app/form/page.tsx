"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ArrowRight, ArrowLeft, Plus, X, CheckCircle2 } from "lucide-react"
import type {
  ExtractedResumeData,
  ExtractedExperienceEntry,
  ExtractedEducationEntry,
  ExtractedCertificationEntry,
  ExtractedLanguageEntry,
  ExtractedProjectEntry,
} from "@/lib/types"
import { StylePicker, type StylePresetId } from "@/components/style-picker"
import { loadEvaluationSummary, type EvaluationSummary } from "@/lib/evaluate/summary"
import { findMarkerGaps, applyGapFills, type GapRef } from "@/lib/workflow/gap-markers"
import { ALL_METRIC_MARKERS } from "@/lib/workflow/shared-templates"
import type { ImprovedContent } from "@/lib/workflow/content-improver"
import { Loader2 } from "lucide-react"

// The improve step runs at most once per corrected dataset. The stored result is keyed by a
// hash of the inputs so a re-visit with unchanged data reuses it instead of calling the API.
interface StoredImprovedContent {
  hash: string
  content: ImprovedContent
}

function hashInputs(data: ExtractedResumeData, summary: EvaluationSummary): string {
  const payload = JSON.stringify([data, summary.sourceResumeText, summary.jobDescription])
  let hash = 5381
  for (let i = 0; i < payload.length; i++) {
    hash = ((hash << 5) + hash + payload.charCodeAt(i)) | 0
  }
  return hash.toString(36)
}

/** Render a gap text with the marker visually highlighted. */
function GapText({ text }: { text: string }) {
  const marker = ALL_METRIC_MARKERS.find((m) => text.includes(m))
  if (!marker) return <>{text}</>
  const [before, ...rest] = text.split(marker)
  return (
    <>
      {before}
      <span className="rounded bg-amber-100 dark:bg-amber-900/40 px-1 font-medium text-amber-800 dark:text-amber-200">
        {marker}
      </span>
      {rest.join(marker)}
    </>
  )
}

export default function FormPage() {
  const router = useRouter()
  const [data, setData] = useState<ExtractedResumeData | null>(null)
  const [newSkill, setNewSkill] = useState("")
  const [phase, setPhase] = useState<"review" | "gaps">("review")
  const [improved, setImproved] = useState<ImprovedContent | null>(null)
  const [gaps, setGaps] = useState<GapRef[]>([])
  const [fills, setFills] = useState<Record<string, string>>({})
  const [improving, setImproving] = useState(false)
  const [improveError, setImproveError] = useState<string | null>(null)
  const [csrfToken, setCsrfToken] = useState<string | null>(null)

  useEffect(() => {
    const saved = localStorage.getItem("formData")
    if (!saved) {
      router.push("/evaluate")
      return
    }
    try {
      setData(JSON.parse(saved))
    } catch {
      router.push("/evaluate")
      return
    }
    fetch("/api/csrf-token")
      .then((res) => res.json())
      .then((tokenData) => setCsrfToken(tokenData.token))
      .catch(() => {})
  }, [router])

  if (!data) return null

  const update = (patch: Partial<ExtractedResumeData>) => setData((prev) => prev ? { ...prev, ...patch } : prev)

  const updateExperience = (index: number, patch: Partial<ExtractedExperienceEntry>) => {
    const updated = [...(data.experience ?? [])]
    updated[index] = { ...updated[index], ...patch }
    update({ experience: updated })
  }

  const updateEducation = (index: number, patch: Partial<ExtractedEducationEntry>) => {
    const updated = [...(data.education ?? [])]
    updated[index] = { ...updated[index], ...patch }
    update({ education: updated })
  }

  const updateCertification = (index: number, patch: Partial<ExtractedCertificationEntry>) => {
    const updated = [...(data.certifications ?? [])]
    updated[index] = { ...updated[index], ...patch }
    update({ certifications: updated })
  }

  const addCertification = () => update({ certifications: [...(data.certifications ?? []), {}] })

  const removeCertification = (index: number) =>
    update({ certifications: (data.certifications ?? []).filter((_, i) => i !== index) })

  const updateLanguage = (index: number, patch: Partial<ExtractedLanguageEntry>) => {
    const updated = [...(data.languages ?? [])]
    updated[index] = { ...updated[index], ...patch }
    update({ languages: updated })
  }

  const addLanguage = () => update({ languages: [...(data.languages ?? []), {}] })

  const removeLanguage = (index: number) =>
    update({ languages: (data.languages ?? []).filter((_, i) => i !== index) })

  const updateProject = (index: number, patch: Partial<ExtractedProjectEntry>) => {
    const updated = [...(data.projects ?? [])]
    updated[index] = { ...updated[index], ...patch }
    update({ projects: updated })
  }

  const addProject = () => update({ projects: [...(data.projects ?? []), {}] })

  const removeProject = (index: number) =>
    update({ projects: (data.projects ?? []).filter((_, i) => i !== index) })

  const addSkill = () => {
    const skill = newSkill.trim()
    if (!skill) return
    const skills = [...(data.skills ?? [])]
    if (!skills.includes(skill)) skills.push(skill)
    update({ skills })
    setNewSkill("")
  }

  const removeSkill = (skill: string) => {
    update({ skills: (data.skills ?? []).filter((s) => s !== skill) })
  }

  const proceedWithContent = (content: ImprovedContent, currentHash: string) => {
    const contentGaps = findMarkerGaps(content)
    setImproved(content)
    if (contentGaps.length === 0) {
      // Nothing to fill — go straight to generation with the improved content.
      localStorage.setItem("improvedContent", JSON.stringify({ hash: currentHash, content } satisfies StoredImprovedContent))
      router.push("/generate")
      return
    }
    setGaps(contentGaps)
    setFills({})
    setPhase("gaps")
    window.scrollTo({ top: 0 })
  }

  // Phase A submit: persist corrections, run the improve step ONCE, then review gaps.
  const handleContinue = async () => {
    localStorage.setItem("formData", JSON.stringify(data))
    const summary = loadEvaluationSummary()
    if (!summary) {
      router.push("/evaluate")
      return
    }
    const currentHash = hashInputs(data, summary)

    // Reuse a previous improve result for identical inputs — never run the step twice.
    const storedRaw = localStorage.getItem("improvedContent")
    if (storedRaw) {
      try {
        const stored = JSON.parse(storedRaw) as StoredImprovedContent
        if (stored.hash === currentHash && stored.content) {
          proceedWithContent(stored.content, currentHash)
          return
        }
      } catch {
        // Corrupt store — fall through to the API (its KV cache still guards re-runs).
      }
    }

    setImproving(true)
    setImproveError(null)
    try {
      const response = await fetch("/api/improve-content", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(csrfToken && { "x-csrf-token": csrfToken }),
        },
        body: JSON.stringify({ formData: data, evaluationContext: summary }),
      })
      if (response.status === 401) {
        router.push("/evaluate?reason=expired")
        return
      }
      const result = await response.json()
      if (!response.ok || result.error) {
        throw new Error(result.error || `Request failed (${response.status})`)
      }
      const content = result.improvedContent as ImprovedContent
      localStorage.setItem("improvedContent", JSON.stringify({ hash: currentHash, content } satisfies StoredImprovedContent))
      proceedWithContent(content, currentHash)
    } catch (err) {
      setImproveError(err instanceof Error ? err.message : "Improvement failed. Please try again.")
    } finally {
      setImproving(false)
    }
  }

  // Phase B submit: apply the user's figures; skipped markers are stripped server-side.
  const handleGenerate = () => {
    if (!improved) return
    const summary = loadEvaluationSummary()
    const currentHash = summary && data ? hashInputs(data, summary) : ""
    const filled = applyGapFills(improved, fills)
    localStorage.setItem("improvedContent", JSON.stringify({ hash: currentHash, content: filled } satisfies StoredImprovedContent))
    router.push("/generate")
  }

  const handleReEvaluate = () => {
    localStorage.setItem("formData", JSON.stringify(data))
    router.push("/evaluate")
  }

  // ─── Phase B: fill metric gaps in the improved content ─────────────────────
  if (phase === "gaps") {
    return (
      <div className="min-h-screen bg-background py-8">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              <span className="text-sm text-muted-foreground font-medium">Content improved</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Add Your Real Numbers</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              The AI never invents figures. Where a number would make a bullet stronger, it left a
              highlighted placeholder — fill in the real value if you know it. Anything you leave
              blank is removed and the sentence stays qualitative.
            </p>
          </div>

          <div className="space-y-4">
            {gaps.map((gap) => (
              <Card key={gap.id}>
                <CardContent className="pt-6 space-y-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{gap.label}</p>
                  <p className="text-sm leading-relaxed">
                    <GapText text={gap.text} />
                  </p>
                  <div className="space-y-1">
                    <Label htmlFor={`fill-${gap.id}`}>Your real figure (optional)</Label>
                    <Input
                      id={`fill-${gap.id}`}
                      value={fills[gap.id] ?? ""}
                      onChange={(e) => setFills((prev) => ({ ...prev, [gap.id]: e.target.value }))}
                      placeholder="e.g. 30%, €50k, 12 people…"
                      className="max-w-xs"
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-between">
            <Button variant="ghost" onClick={() => setPhase("review")} className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Review
            </Button>
            <Button size="lg" onClick={handleGenerate} className="gap-2">
              Generate My Resume
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // ─── Phase A: review and correct the extracted data ────────────────────────
  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container mx-auto px-4 max-w-3xl">

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            <span className="text-sm text-muted-foreground font-medium">Evaluation complete</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Review Extracted Data</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Verify the information extracted from your resume. Correct anything the AI got wrong — this directly improves the generated result.
          </p>
        </div>

        <div className="space-y-6">

          {/* Personal Info */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Personal Information</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" value={data.fullName ?? ""} onChange={(e) => update({ fullName: e.target.value })} placeholder="Jane Smith" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={data.email ?? ""} onChange={(e) => update({ email: e.target.value })} placeholder="jane@example.com" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" value={data.phone ?? ""} onChange={(e) => update({ phone: e.target.value })} placeholder="+1 555 000 0000" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="address">Location</Label>
                <Input id="address" value={data.address ?? ""} onChange={(e) => update({ address: e.target.value })} placeholder="City, Country" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="jobTitle">Current/Target Job Title</Label>
                <Input id="jobTitle" value={data.jobTitle ?? ""} onChange={(e) => update({ jobTitle: e.target.value })} placeholder="Senior Software Engineer" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="linkedin">LinkedIn URL</Label>
                <Input id="linkedin" value={data.linkedin ?? ""} onChange={(e) => update({ linkedin: e.target.value })} placeholder="linkedin.com/in/janesmith" />
              </div>

            </CardContent>
          </Card>

          {/* Professional Summary */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Professional Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={data.professionalSummary ?? ""}
                onChange={(e) => update({ professionalSummary: e.target.value })}
                placeholder="2–3 sentence summary of your professional value proposition..."
                rows={4}
                className="resize-none"
              />
            </CardContent>
          </Card>

          {/* Experience */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Work Experience</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {(data.experience ?? []).map((exp, i) => (
                <div key={i} className="space-y-3">
                  {i > 0 && <Separator />}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Job Title</Label>
                      <Input
                        value={exp.role ?? ""}
                        onChange={(e) => updateExperience(i, { role: e.target.value })}
                        placeholder="Software Engineer"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Company</Label>
                      <Input
                        value={exp.company ?? ""}
                        onChange={(e) => updateExperience(i, { company: e.target.value })}
                        placeholder="Acme Corp"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Start Date</Label>
                      <Input
                        value={exp.startDate ?? ""}
                        onChange={(e) => updateExperience(i, { startDate: e.target.value })}
                        placeholder="Jan 2022"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>End Date</Label>
                      <Input
                        value={exp.isCurrent ? "Present" : (exp.endDate ?? "")}
                        onChange={(e) => {
                          const val = e.target.value
                          updateExperience(i, { endDate: val === "Present" ? undefined : val, isCurrent: val === "Present" })
                        }}
                        placeholder="Present or Dec 2023"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Achievements & Responsibilities</Label>
                    <Textarea
                      value={exp.description ?? ""}
                      onChange={(e) => updateExperience(i, { description: e.target.value })}
                      placeholder="Led team of 6 engineers, shipped 3 major features..."
                      rows={3}
                      className="resize-none"
                    />
                  </div>
                </div>
              ))}
              {(data.experience ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">No experience entries extracted. The AI will use your resume text directly.</p>
              )}
            </CardContent>
          </Card>

          {/* Education */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Education</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {(data.education ?? []).map((edu, i) => (
                <div key={i} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {i > 0 && <div className="sm:col-span-2"><Separator /></div>}
                  <div className="space-y-1">
                    <Label>School / University</Label>
                    <Input
                      value={edu.school ?? ""}
                      onChange={(e) => updateEducation(i, { school: e.target.value })}
                      placeholder="MIT"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Degree</Label>
                    <Input
                      value={edu.degree ?? ""}
                      onChange={(e) => updateEducation(i, { degree: e.target.value })}
                      placeholder="BSc Computer Science"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Start Year</Label>
                    <Input
                      value={edu.startDate ?? ""}
                      onChange={(e) => updateEducation(i, { startDate: e.target.value })}
                      placeholder="2018"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>End Year</Label>
                    <Input
                      value={edu.endDate ?? ""}
                      onChange={(e) => updateEducation(i, { endDate: e.target.value })}
                      placeholder="2022"
                    />
                  </div>
                </div>
              ))}
              {(data.education ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">No education entries extracted.</p>
              )}
            </CardContent>
          </Card>

          {/* Skills */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Skills</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {(data.skills ?? []).map((skill) => (
                  <Badge key={skill} variant="secondary" className="gap-1 pr-1">
                    {skill}
                    <button
                      onClick={() => removeSkill(skill)}
                      className="ml-1 rounded-full hover:bg-muted-foreground/20 p-0.5"
                      aria-label={`Remove ${skill}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addSkill())}
                  placeholder="Add a skill..."
                  className="max-w-xs"
                />
                <Button variant="outline" size="sm" onClick={addSkill} disabled={!newSkill.trim()}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Certifications */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">Certifications</CardTitle>
              <Button variant="outline" size="sm" onClick={addCertification} className="gap-1">
                <Plus className="h-4 w-4" /> Add
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {(data.certifications ?? []).map((cert, i) => (
                <div key={i} className="space-y-3">
                  {i > 0 && <Separator />}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1 sm:col-span-2">
                      <Label>Certification</Label>
                      <Input
                        value={cert.name ?? ""}
                        onChange={(e) => updateCertification(i, { name: e.target.value })}
                        placeholder="AWS Certified Solutions Architect"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Year</Label>
                      <div className="flex gap-2">
                        <Input
                          value={cert.year ?? ""}
                          onChange={(e) => updateCertification(i, { year: e.target.value })}
                          placeholder="2023"
                        />
                        <Button variant="ghost" size="icon" onClick={() => removeCertification(i)} aria-label="Remove certification">
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-1 sm:col-span-3">
                      <Label>Issuer</Label>
                      <Input
                        value={cert.issuer ?? ""}
                        onChange={(e) => updateCertification(i, { issuer: e.target.value })}
                        placeholder="Amazon Web Services"
                      />
                    </div>
                  </div>
                </div>
              ))}
              {(data.certifications ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">No certifications extracted. Add any you hold.</p>
              )}
            </CardContent>
          </Card>

          {/* Languages */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">Languages</CardTitle>
              <Button variant="outline" size="sm" onClick={addLanguage} className="gap-1">
                <Plus className="h-4 w-4" /> Add
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {(data.languages ?? []).map((lang, i) => (
                <div key={i} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {i > 0 && <div className="sm:col-span-2"><Separator /></div>}
                  <div className="space-y-1">
                    <Label>Language</Label>
                    <Input
                      value={lang.language ?? ""}
                      onChange={(e) => updateLanguage(i, { language: e.target.value })}
                      placeholder="English"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Proficiency</Label>
                    <div className="flex gap-2">
                      <Input
                        value={lang.proficiency ?? ""}
                        onChange={(e) => updateLanguage(i, { proficiency: e.target.value })}
                        placeholder="Native, Fluent, B2..."
                      />
                      <Button variant="ghost" size="icon" onClick={() => removeLanguage(i)} aria-label="Remove language">
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
              {(data.languages ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">No languages extracted. Add any you speak.</p>
              )}
            </CardContent>
          </Card>

          {/* Projects */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">Projects</CardTitle>
              <Button variant="outline" size="sm" onClick={addProject} className="gap-1">
                <Plus className="h-4 w-4" /> Add
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {(data.projects ?? []).map((project, i) => (
                <div key={i} className="space-y-3">
                  {i > 0 && <Separator />}
                  <div className="flex gap-2 items-end">
                    <div className="space-y-1 flex-1">
                      <Label>Project Name</Label>
                      <Input
                        value={project.name ?? ""}
                        onChange={(e) => updateProject(i, { name: e.target.value })}
                        placeholder="Open-source analytics dashboard"
                      />
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => removeProject(i)} aria-label="Remove project">
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="space-y-1">
                    <Label>Description</Label>
                    <Textarea
                      value={project.description ?? ""}
                      onChange={(e) => updateProject(i, { description: e.target.value })}
                      placeholder="What the project does and your role in it..."
                      rows={2}
                      className="resize-none"
                    />
                  </div>
                </div>
              ))}
              {(data.projects ?? []).length === 0 && (
                <p className="text-sm text-muted-foreground">No projects extracted. Add any that strengthen your application.</p>
              )}
            </CardContent>
          </Card>

          {/* Resume Style — template preset picker */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Resume Style</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-3">
                Pick a template — this shapes the look of your generated resume. You can leave it
                unset and the AI will choose based on your field.
              </p>
              <StylePicker
                value={data.preferredStyle}
                onChange={(style: StylePresetId) => update({ preferredStyle: style })}
              />
            </CardContent>
          </Card>

        </div>

        {/* Actions */}
        {improveError && (
          <div className="mt-6 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {improveError}
          </div>
        )}
        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-between">
          <Button variant="ghost" onClick={handleReEvaluate} className="gap-2" disabled={improving}>
            <ArrowLeft className="h-4 w-4" />
            Edit &amp; Re-evaluate
          </Button>
          <Button size="lg" onClick={handleContinue} className="gap-2" disabled={improving}>
            {improving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Improving your content…
              </>
            ) : (
              <>
                Continue
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>

      </div>
    </div>
  )
}
