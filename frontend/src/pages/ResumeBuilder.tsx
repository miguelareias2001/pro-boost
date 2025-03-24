import React, { useState } from "react";
import { toast } from "sonner";
import { PageContainer } from "../components/layout/PageContainer";
import {
  FormGroup,
  FormLabel,
  TextInput,
  TextArea,
  SelectInput,
  RemovableFieldGroup,
  AddButton,
  FormActions,
  PrimaryButton,
  SecondaryButton,
} from "../components/ui-elements/FormFields";
import axiosInstance from "@/config/axiosInstance";

interface Experience {
  title: string;
  company: string;
  dates: string;
  description: string;
}

interface Education {
  institution: string;
  degree: string;
  dates: string;
}

interface ResumeData {
  name: string;
  email: string;
  phone: string;
  experience: Experience[];
  education: Education[];
  skills: string;
  template: string;
}

const ResumeBuilder = () => {
  const [resumeData, setResumeData] = useState<ResumeData>({
    name: "",
    email: "",
    phone: "",
    experience: [{ title: "", company: "", dates: "", description: "" }],
    education: [{ institution: "", degree: "", dates: "" }],
    skills: "",
    template: "modern",
  });

  const [previewed, setPreviewed] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Handle change for basic fields
  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { id, value } = e.target;
    setResumeData({
      ...resumeData,
      [id.replace("resume-", "")]: value,
    });
  };

  // Handle change for experience fields
  const handleExperienceChange = (
    index: number,
    field: keyof Experience,
    value: string
  ) => {
    const newExperience = [...resumeData.experience];
    newExperience[index] = { ...newExperience[index], [field]: value };
    setResumeData({ ...resumeData, experience: newExperience });
  };

  // Handle change for education fields
  const handleEducationChange = (
    index: number,
    field: keyof Education,
    value: string
  ) => {
    const newEducation = [...resumeData.education];
    newEducation[index] = { ...newEducation[index], [field]: value };
    setResumeData({ ...resumeData, education: newEducation });
  };

  // Add new experience field
  const addExperience = () => {
    if (resumeData.experience.length < 3) {
      setResumeData({
        ...resumeData,
        experience: [
          ...resumeData.experience,
          { title: "", company: "", dates: "", description: "" },
        ],
      });
    }
  };

  // Remove experience field
  const removeExperience = (index: number) => {
    const newExperience = [...resumeData.experience];
    newExperience.splice(index, 1);
    setResumeData({ ...resumeData, experience: newExperience });
  };

  // Add new education field
  const addEducation = () => {
    if (resumeData.education.length < 2) {
      setResumeData({
        ...resumeData,
        education: [
          ...resumeData.education,
          { institution: "", degree: "", dates: "" },
        ],
      });
    }
  };

  // Remove education field
  const removeEducation = (index: number) => {
    const newEducation = [...resumeData.education];
    newEducation.splice(index, 1);
    setResumeData({ ...resumeData, education: newEducation });
  };

  // Preview resume
  const previewResume = () => {
    // Simple validation
    if (!resumeData.name || !resumeData.email || !resumeData.phone) {
      toast.error("Please fill in all required fields");
      return;
    }

    setPreviewed(true);
  };

  // Generate PDF resume com axiosInstance
  const generateResume = async () => {
    if (!previewed) {
      toast.error('Please preview your resume first');
      return;
    }

    setGenerating(true);

    try {
      const response = await axiosInstance.post('/resume', {
        ...resumeData,
        skills: resumeData.skills.split(',').map(skill => skill.trim()),
        experience: resumeData.experience.map((experience, index) => ({
          ...experience,
          id: index + 1,
        })),
        education: resumeData.education.map((education, index) => ({
          ...education,
          id: index + 1,
        })),
      }, {
        responseType: 'blob', // Para receber o PDF como blob
      });

      const blob = response.data;
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `resume-${resumeData.name || 'user'}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);

      toast.success('Resume generated successfully!', {
        description: 'Your PDF has been downloaded.',
      });
    } catch (error) {
      toast.error('Failed to generate resume', {
        description: 'Please try again later.',
      });
    } finally {
      setGenerating(false);
    }
  };

  // Template options
  const templateOptions = [
    { value: "modern", label: "Modern" },
    { value: "classic", label: "Classic" },
    { value: "minimalist", label: "Minimalist" },
  ];

  return (
    <PageContainer className="bg-gradient-to-br from-blue-50 to-purple-50">
      <div className="page-transition py-12 px-4 sm:px-6 lg:py-16 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold mb-2">Resume Builder</h1>
            <p className="text-foreground/70 max-w-2xl mx-auto">
              Create a professional resume in minutes with our easy-to-use
              builder
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Form Column */}
            <div className="glass-card p-6 rounded-xl">
              <form id="resume-form" className="space-y-4">
                <h2 className="text-xl font-semibold mb-4">
                  Personal Information
                </h2>

                <FormGroup>
                  <FormLabel htmlFor="resume-name">Name</FormLabel>
                  <TextInput
                    id="resume-name"
                    value={resumeData.name}
                    onChange={handleChange}
                    placeholder="John Doe"
                    required
                  />
                </FormGroup>

                <FormGroup>
                  <FormLabel htmlFor="resume-email">Email</FormLabel>
                  <TextInput
                    id="resume-email"
                    type="email"
                    value={resumeData.email}
                    onChange={handleChange}
                    placeholder="john@example.com"
                    required
                  />
                </FormGroup>

                <FormGroup>
                  <FormLabel htmlFor="resume-phone">Phone</FormLabel>
                  <TextInput
                    id="resume-phone"
                    value={resumeData.phone}
                    onChange={handleChange}
                    placeholder="(123) 456-7890"
                    required
                  />
                </FormGroup>

                <h2 className="text-xl font-semibold mt-8 mb-4">Experience</h2>

                {resumeData.experience.map((exp, index) => (
                  <RemovableFieldGroup
                    key={index}
                    onRemove={() => removeExperience(index)}
                    showRemove={resumeData.experience.length > 1}
                  >
                    <FormGroup>
                      <FormLabel htmlFor={`exp-title-${index + 1}`}>
                        Job Title
                      </FormLabel>
                      <TextInput
                        id={`exp-title-${index + 1}`}
                        value={exp.title}
                        onChange={(e) =>
                          handleExperienceChange(index, "title", e.target.value)
                        }
                        placeholder="Software Engineer"
                        required
                      />
                    </FormGroup>

                    <FormGroup>
                      <FormLabel htmlFor={`exp-company-${index + 1}`}>
                        Company
                      </FormLabel>
                      <TextInput
                        id={`exp-company-${index + 1}`}
                        value={exp.company}
                        onChange={(e) =>
                          handleExperienceChange(
                            index,
                            "company",
                            e.target.value
                          )
                        }
                        placeholder="Acme Inc."
                        required
                      />
                    </FormGroup>

                    <FormGroup>
                      <FormLabel htmlFor={`exp-dates-${index + 1}`}>
                        Dates
                      </FormLabel>
                      <TextInput
                        id={`exp-dates-${index + 1}`}
                        value={exp.dates}
                        onChange={(e) =>
                          handleExperienceChange(index, "dates", e.target.value)
                        }
                        placeholder="MM/YYYY - MM/YYYY"
                        required
                      />
                    </FormGroup>

                    <FormGroup>
                      <FormLabel htmlFor={`exp-desc-${index + 1}`}>
                        Description
                      </FormLabel>
                      <TextArea
                        id={`exp-desc-${index + 1}`}
                        value={exp.description}
                        onChange={(e) =>
                          handleExperienceChange(
                            index,
                            "description",
                            e.target.value
                          )
                        }
                        placeholder="Describe your responsibilities and achievements..."
                      />
                    </FormGroup>
                  </RemovableFieldGroup>
                ))}

                {resumeData.experience.length < 3 && (
                  <AddButton
                    id="add-exp-btn"
                    onClick={addExperience}
                    disabled={resumeData.experience.length >= 3}
                  >
                    Add Experience
                  </AddButton>
                )}

                <h2 className="text-xl font-semibold mt-8 mb-4">Education</h2>

                {resumeData.education.map((edu, index) => (
                  <RemovableFieldGroup
                    key={index}
                    onRemove={() => removeEducation(index)}
                    showRemove={resumeData.education.length > 1}
                  >
                    <FormGroup>
                      <FormLabel htmlFor={`edu-inst-${index + 1}`}>
                        Institution
                      </FormLabel>
                      <TextInput
                        id={`edu-inst-${index + 1}`}
                        value={edu.institution}
                        onChange={(e) =>
                          handleEducationChange(
                            index,
                            "institution",
                            e.target.value
                          )
                        }
                        placeholder="University of Technology"
                        required
                      />
                    </FormGroup>

                    <FormGroup>
                      <FormLabel htmlFor={`edu-degree-${index + 1}`}>
                        Degree
                      </FormLabel>
                      <TextInput
                        id={`edu-degree-${index + 1}`}
                        value={edu.degree}
                        onChange={(e) =>
                          handleEducationChange(index, "degree", e.target.value)
                        }
                        placeholder="Bachelor of Science in Computer Science"
                        required
                      />
                    </FormGroup>

                    <FormGroup>
                      <FormLabel htmlFor={`edu-dates-${index + 1}`}>
                        Dates
                      </FormLabel>
                      <TextInput
                        id={`edu-dates-${index + 1}`}
                        value={edu.dates}
                        onChange={(e) =>
                          handleEducationChange(index, "dates", e.target.value)
                        }
                        placeholder="MM/YYYY - MM/YYYY"
                        required
                      />
                    </FormGroup>
                  </RemovableFieldGroup>
                ))}

                {resumeData.education.length < 2 && (
                  <AddButton
                    id="add-edu-btn"
                    onClick={addEducation}
                    disabled={resumeData.education.length >= 2}
                  >
                    Add Education
                  </AddButton>
                )}

                <h2 className="text-xl font-semibold mt-8 mb-4">
                  Additional Information
                </h2>

                <FormGroup>
                  <FormLabel htmlFor="resume-skills">Skills</FormLabel>
                  <TextInput
                    id="resume-skills"
                    value={resumeData.skills}
                    onChange={handleChange}
                    placeholder="e.g., JavaScript, Teamwork"
                  />
                </FormGroup>

                <FormGroup>
                  <FormLabel htmlFor="resume-template">Template</FormLabel>
                  <SelectInput
                    id="resume-template"
                    options={templateOptions}
                    value={resumeData.template}
                    onChange={handleChange}
                    required
                  />
                </FormGroup>

                <FormActions>
                  <SecondaryButton
                    id="preview-resume-btn"
                    type="button"
                    onClick={previewResume}
                  >
                    Preview
                  </SecondaryButton>

                  <PrimaryButton
                    id="generate-resume-btn"
                    type="button"
                    onClick={generateResume}
                    disabled={!previewed || generating}
                  >
                    {generating ? "Generating..." : "Generate PDF"}
                  </PrimaryButton>
                </FormActions>
              </form>
            </div>

            {/* Preview Column */}
            <div className="preview-container">
              <h2 className="text-xl font-semibold mb-6">Preview</h2>

              <div
                id="resume-preview"
                className={`p-6 border rounded-md min-h-[600px] bg-white transition-opacity ${
                  previewed ? "opacity-100" : "opacity-50"
                }`}
              >
                {previewed ? (
                  <div className={`resume-${resumeData.template}`}>
                    <div className="text-center mb-6">
                      <h1 className="text-2xl font-bold mb-2">
                        {resumeData.name || "Your Name"}
                      </h1>
                      <p className="text-muted-foreground">
                        {resumeData.email && resumeData.phone
                          ? `${resumeData.email} | ${resumeData.phone}`
                          : "Email | Phone"}
                      </p>
                    </div>

                    <h2 className="text-lg font-semibold border-b pb-1 mb-3">
                      Experience
                    </h2>
                    {resumeData.experience.map((exp, index) => (
                      <div key={index} className="mb-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="font-medium">
                              {exp.title || "Position Title"}
                            </h3>
                            <p className="text-muted-foreground">
                              {exp.company || "Company Name"}
                            </p>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {exp.dates || "Dates"}
                          </span>
                        </div>
                        {exp.description && (
                          <p className="mt-1 text-sm">{exp.description}</p>
                        )}
                      </div>
                    ))}

                    <h2 className="text-lg font-semibold border-b pb-1 mb-3 mt-6">
                      Education
                    </h2>
                    {resumeData.education.map((edu, index) => (
                      <div key={index} className="mb-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="font-medium">
                              {edu.institution || "Institution Name"}
                            </h3>
                            <p className="text-muted-foreground">
                              {edu.degree || "Degree"}
                            </p>
                          </div>
                          <span className="text-sm text-muted-foreground">
                            {edu.dates || "Dates"}
                          </span>
                        </div>
                      </div>
                    ))}

                    {resumeData.skills && (
                      <>
                        <h2 className="text-lg font-semibold border-b pb-1 mb-3 mt-6">
                          Skills
                        </h2>
                        <div className="flex flex-wrap gap-2">
                          {resumeData.skills.split(",").map((skill, index) => (
                            <span
                              key={index}
                              className="px-2 py-1 bg-secondary rounded-md text-sm"
                            >
                              {skill.trim()}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center">
                    <p className="text-muted-foreground">
                      Click "Preview" to see your resume
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

export default ResumeBuilder;
