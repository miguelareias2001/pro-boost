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

export default function FormPage() {
  const router = useRouter()
  const [data, setData] = useState<ExtractedResumeData | null>(null)
  const [newSkill, setNewSkill] = useState("")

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
