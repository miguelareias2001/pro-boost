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
import { ArrowRight, ArrowLeft, Plus, X, CheckCircle2, ImagePlus } from "lucide-react"
import { toast } from "sonner"
import type { ExtractedResumeData, ExtractedExperienceEntry, ExtractedEducationEntry } from "@/lib/types"
import { StylePicker, type StylePresetId } from "@/components/style-picker"

export default function FormPage() {
  const router = useRouter()
  const [data, setData] = useState<ExtractedResumeData | null>(null)
  const [newSkill, setNewSkill] = useState("")
  // GDPR consent for the optional profile photo (personal data, near Art. 9).
  // The photo is processed only to embed it in the generated resume; we don't
  // retain it server-side. User must consent before attaching one.
  const [photoConsent, setPhotoConsent] = useState(false)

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
    }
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

  // Square-crop + downscale the chosen image to a small JPEG data URI. The server
  // drops it into a fixed top-right slot of the generated resume header, so the only
  // thing that matters here is producing a clean, reasonably-sized square.
  const handlePhotoUpload = (file: File) => {
    if (!file.type.startsWith("image/")) return
    const reader = new FileReader()
    reader.onerror = () => toast.error("Could not read that image file")
    reader.onload = () => {
      const img = new window.Image()
      // Without onerror, a corrupt/zero-byte/spoofed image never fires onload,
      // so the preview silently never appears and the user gets no feedback.
      img.onerror = () => toast.error("That image could not be decoded — try a different file")
      img.onload = () => {
        const SIZE = 240
        const canvas = document.createElement("canvas")
        canvas.width = SIZE
        canvas.height = SIZE
        const ctx = canvas.getContext("2d")
        if (!ctx) return
        const side = Math.min(img.width, img.height)
        const sx = (img.width - side) / 2
        const sy = (img.height - side) / 2
        ctx.drawImage(img, sx, sy, side, side, 0, 0, SIZE, SIZE)
        update({ photoDataUri: canvas.toDataURL("image/jpeg", 0.85) })
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  }

  const handleGenerate = () => {
    localStorage.setItem("formData", JSON.stringify(data))
    router.push("/generate")
  }

  const handleReEvaluate = () => {
    localStorage.setItem("formData", JSON.stringify(data))
    router.push("/evaluate")
  }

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

              {/* Optional profile photo — user-controlled, placed top-right of the header */}
              <div className="space-y-1.5 sm:col-span-2">
                <Label>
                  Profile Photo <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <div className="flex items-center gap-4">
                  {data.photoDataUri ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={data.photoDataUri} alt="Profile preview" className="h-16 w-16 rounded-full border object-cover" />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed text-muted-foreground">
                      <ImagePlus className="h-5 w-5" />
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!photoConsent}
                      onClick={() => document.getElementById("photoInput")?.click()}
                    >
                      {data.photoDataUri ? "Change photo" : "Upload photo"}
                    </Button>
                    {data.photoDataUri && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => update({ photoDataUri: undefined })}>
                        Remove
                      </Button>
                    )}
                  </div>
                  <input
                    id="photoInput"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) handlePhotoUpload(f)
                      e.target.value = ""
                    }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">Appears in the top-right of the header. Leave empty for an ATS / region-neutral resume.</p>
                <label className="flex items-start gap-2 text-xs text-muted-foreground mt-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={photoConsent}
                    onChange={(e) => {
                      setPhotoConsent(e.target.checked)
                      // Withdrawing consent removes the photo immediately.
                      if (!e.target.checked && data.photoDataUri) {
                        update({ photoDataUri: undefined })
                      }
                    }}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-input accent-primary"
                  />
                  <span>
                    I consent to my photo being processed solely to embed it in my generated resume.
                    Pro Boost does not retain the photo beyond the generated document, does not use it
                    for any other purpose, and deletes it from this browser when I clear my data.{" "}
                    <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline dark:text-blue-400">
                      Privacy policy
                    </a>.
                  </span>
                </label>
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
        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-between">
          <Button variant="ghost" onClick={handleReEvaluate} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Edit &amp; Re-evaluate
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
