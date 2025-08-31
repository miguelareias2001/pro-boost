"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, ArrowRight, Plus, X, User, Briefcase, GraduationCap, Award } from "lucide-react"

type FormData = {
  // Personal information
  fullName: string
  email: string
  phone: string
  address: string
  website: string
  linkedin: string

  // For resume
  professionalSummary: string
  experience: Array<{
    company: string
    position: string
    duration: string
    description: string
  }>
  education: Array<{
    institution: string
    degree: string
    year: string
  }>
  skills: string[]

  // For business card
  jobTitle: string
  company: string

  // For email signature
  department: string
}

export default function FormPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const selectedTypes = searchParams.getAll("types")

  const [formData, setFormData] = useState<FormData>({
    fullName: "",
    email: "",
    phone: "",
    address: "",
    website: "",
    linkedin: "",
    professionalSummary: "",
    experience: [{ company: "", position: "", duration: "", description: "" }],
    education: [{ institution: "", degree: "", year: "" }],
    skills: [],
    jobTitle: "",
    company: "",
    department: "",
  })

  const [skillInput, setSkillInput] = useState("")

  const handleInputChange = (field: keyof FormData, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const addExperience = () => {
    setFormData((prev) => ({
      ...prev,
      experience: [...prev.experience, { company: "", position: "", duration: "", description: "" }],
    }))
  }

  const removeExperience = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      experience: prev.experience.filter((_, i) => i !== index),
    }))
  }

  const addEducation = () => {
    setFormData((prev) => ({
      ...prev,
      education: [...prev.education, { institution: "", degree: "", year: "" }],
    }))
  }

  const removeEducation = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      education: prev.education.filter((_, i) => i !== index),
    }))
  }

  const addSkill = () => {
    if (skillInput.trim()) {
      setFormData((prev) => ({
        ...prev,
        skills: [...prev.skills, skillInput.trim()],
      }))
      setSkillInput("")
    }
  }

  const removeSkill = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      skills: prev.skills.filter((_, i) => i !== index),
    }))
  }

  const handleContinue = () => {
    // Save data to localStorage for next step
    localStorage.setItem("formData", JSON.stringify(formData))

    const params = new URLSearchParams()
    selectedTypes.forEach((type) => params.append("types", type))
    router.push(`/styles?${params.toString()}`)
  }

  const needsResumeFields = selectedTypes.includes("resume")
  const needsBusinessCardFields = selectedTypes.includes("business-card")
  const needsEmailSignatureFields = selectedTypes.includes("email-signature")

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="outline" onClick={() => router.back()} className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Tell Us About Yourself</h1>
            <p className="text-gray-600 dark:text-gray-400">
              Fill in your information to create personalized documents
            </p>
          </div>
        </div>

        <div className="space-y-8">
          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Personal Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="fullName">Full Name *</Label>
                  <Input
                    id="fullName"
                    value={formData.fullName}
                    onChange={(e) => handleInputChange("fullName", e.target.value)}
                    placeholder="John Doe"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email Address *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    placeholder="john@example.com"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => handleInputChange("phone", e.target.value)}
                    placeholder="+1 (555) 123-4567"
                  />
                </div>
                <div>
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => handleInputChange("address", e.target.value)}
                    placeholder="New York, NY"
                  />
                </div>
                <div>
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    value={formData.website}
                    onChange={(e) => handleInputChange("website", e.target.value)}
                    placeholder="https://johndoe.com"
                  />
                </div>
                <div>
                  <Label htmlFor="linkedin">LinkedIn Profile</Label>
                  <Input
                    id="linkedin"
                    value={formData.linkedin}
                    onChange={(e) => handleInputChange("linkedin", e.target.value)}
                    placeholder="https://linkedin.com/in/johndoe"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Professional Information */}
          {(needsBusinessCardFields || needsEmailSignatureFields) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5" />
                  Professional Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="jobTitle">Job Title</Label>
                    <Input
                      id="jobTitle"
                      value={formData.jobTitle}
                      onChange={(e) => handleInputChange("jobTitle", e.target.value)}
                      placeholder="Senior Software Engineer"
                    />
                  </div>
                  <div>
                    <Label htmlFor="company">Company</Label>
                    <Input
                      id="company"
                      value={formData.company}
                      onChange={(e) => handleInputChange("company", e.target.value)}
                      placeholder="Tech Corp Inc."
                    />
                  </div>
                  {needsEmailSignatureFields && (
                    <div>
                      <Label htmlFor="department">Department</Label>
                      <Input
                        id="department"
                        value={formData.department}
                        onChange={(e) => handleInputChange("department", e.target.value)}
                        placeholder="Engineering"
                      />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Resume-specific fields */}
          {needsResumeFields && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Professional Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="Write a brief professional summary highlighting your key achievements and career goals..."
                    value={formData.professionalSummary}
                    onChange={(e) => handleInputChange("professionalSummary", e.target.value)}
                    rows={4}
                    className="resize-none"
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5" />
                    Work Experience
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {formData.experience.map((exp, index) => (
                    <div key={index} className="border rounded-lg p-4 space-y-4 relative">
                      {formData.experience.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeExperience(index)}
                          className="absolute top-2 right-2 text-red-500 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                      <div className="grid md:grid-cols-3 gap-4">
                        <div>
                          <Label>Company</Label>
                          <Input
                            value={exp.company}
                            onChange={(e) => {
                              const newExp = [...formData.experience]
                              newExp[index].company = e.target.value
                              handleInputChange("experience", newExp)
                            }}
                            placeholder="Company Name"
                          />
                        </div>
                        <div>
                          <Label>Position</Label>
                          <Input
                            value={exp.position}
                            onChange={(e) => {
                              const newExp = [...formData.experience]
                              newExp[index].position = e.target.value
                              handleInputChange("experience", newExp)
                            }}
                            placeholder="Job Title"
                          />
                        </div>
                        <div>
                          <Label>Duration</Label>
                          <Input
                            value={exp.duration}
                            onChange={(e) => {
                              const newExp = [...formData.experience]
                              newExp[index].duration = e.target.value
                              handleInputChange("experience", newExp)
                            }}
                            placeholder="Jan 2020 - Present"
                          />
                        </div>
                      </div>
                      <div>
                        <Label>Job Description</Label>
                        <Textarea
                          value={exp.description}
                          onChange={(e) => {
                            const newExp = [...formData.experience]
                            newExp[index].description = e.target.value
                            handleInputChange("experience", newExp)
                          }}
                          placeholder="Describe your responsibilities and achievements..."
                          rows={3}
                          className="resize-none"
                        />
                      </div>
                    </div>
                  ))}
                  <Button onClick={addExperience} variant="outline" className="flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Add Experience
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <GraduationCap className="h-5 w-5" />
                    Education
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {formData.education.map((edu, index) => (
                    <div key={index} className="border rounded-lg p-4 space-y-4 relative">
                      {formData.education.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeEducation(index)}
                          className="absolute top-2 right-2 text-red-500 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                      <div className="grid md:grid-cols-3 gap-4">
                        <div>
                          <Label>Institution</Label>
                          <Input
                            value={edu.institution}
                            onChange={(e) => {
                              const newEdu = [...formData.education]
                              newEdu[index].institution = e.target.value
                              handleInputChange("education", newEdu)
                            }}
                            placeholder="University Name"
                          />
                        </div>
                        <div>
                          <Label>Degree</Label>
                          <Input
                            value={edu.degree}
                            onChange={(e) => {
                              const newEdu = [...formData.education]
                              newEdu[index].degree = e.target.value
                              handleInputChange("education", newEdu)
                            }}
                            placeholder="Bachelor of Science"
                          />
                        </div>
                        <div>
                          <Label>Year</Label>
                          <Input
                            value={edu.year}
                            onChange={(e) => {
                              const newEdu = [...formData.education]
                              newEdu[index].year = e.target.value
                              handleInputChange("education", newEdu)
                            }}
                            placeholder="2020"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  <Button onClick={addEducation} variant="outline" className="flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Add Education
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="h-5 w-5" />
                    Skills
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter a skill…"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault() // keep the form from submitting
                          addSkill()
                        }
                      }}
                    />
                    <Button onClick={addSkill} type="button">
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.skills.map((skill, index) => (
                      <div
                        key={index}
                        className="bg-blue-100 dark:bg-blue-900 px-3 py-1 rounded-full text-sm flex items-center gap-2"
                      >
                        {skill}
                        <button onClick={() => removeSkill(index)} className="text-red-500 hover:text-red-700 ml-1">
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          <div className="flex justify-end pt-6">
            <Button onClick={handleContinue} size="lg" className="flex items-center gap-2">
              Continue to Styles
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
