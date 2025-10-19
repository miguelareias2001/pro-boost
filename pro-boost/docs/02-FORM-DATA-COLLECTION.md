# Domain 2: Form Data Collection

## Overview
The Form Data Collection phase gathers personal, professional, and resume-specific information from users. This is where users input the content that will be used to generate their documents.

## Files Involved
- **`app/form/page.tsx`**: Multi-step form component (585 lines)
- **`lib/types.ts`**: `FormData`, `ExperienceEntry`, `EducationEntry` type definitions

## Key Data Structures

### FormData Interface
```typescript
export interface FormData {
  // Personal information (always required)
  fullName: string
  email: string
  phone: string
  address: string
  website: string
  linkedin: string

  // Professional information (business cards & email signatures)
  jobTitle: string
  company: string
  department: string

  // Resume-specific fields
  professionalSummary: string
  experience: ExperienceEntry[]
  education: EducationEntry[]
  skills: string[]
}

export interface ExperienceEntry {
  company: string
  position: string
  duration: string
  description: string
}

export interface EducationEntry {
  institution: string
  degree: string
  year: string
}
```

## Data Flow

### Input
1. **From Home Page**: Query parameters `?types=resume&types=business-card`
2. **Extracted via**: `useSearchParams()` → `searchParams.getAll("types")`

### Processing
- Initialize form with empty fields
- Validate based on selected document types
- Support dynamic addition/removal of experience & education entries
- Store skills as tag-like entries

### Output
- Save to localStorage: `localStorage.setItem("formData", JSON.stringify(formData))`
- Pass to next step (styles selection) via URL params

## Form Structure

### Personal Information Section
All fields shown for all document types:
- **Full Name** (required)
- **Email** (required, email validation)
- **Phone** (required, phone format validation)
- **Address** (optional)
- **Website** (optional, URL validation)
- **LinkedIn** (optional)

### Professional Information Section
Shown when resume OR business card OR email signature selected:
- **Job Title** (required for business card/email signature)
- **Company** (required for business card/email signature)
- **Department** (optional)

### Resume-Specific Sections
Only shown when resume is in selected types:

#### Professional Summary
- Rich text area for career overview
- Required for resumes

#### Experience Entries (Dynamic Array)
Each entry contains:
- Company name
- Job position
- Duration (e.g., "Jan 2020 - Present")
- Description (bullets/achievements)

Features:
- Add button to create new entries
- Remove (X) button on each entry
- Must have at least 1 valid entry to proceed

#### Education Entries (Dynamic Array)
Each entry contains:
- Institution name
- Degree/Field
- Year or graduation date

Features:
- Add button to create new entries
- Remove (X) button on each entry

#### Skills (Tag Input)
- Skill name input field
- Add button or Enter key to add
- Display as removable badges
- Requirement: Minimum 3 skills for resume

## Validation Logic

### Conditional Validation
```typescript
const needsResumeFields = selectedTypes.includes("resume")
const needsProfessionalFields = 
  selectedTypes.includes("business-card") || 
  selectedTypes.includes("email-signature")
```

### Validation Rules

| Field | Rule | Applies To |
|-------|------|-----------|
| Full Name | Required, 2+ chars | Always |
| Email | Required, valid email | Always |
| Phone | Required, valid format | Always |
| Professional Summary | Required, 10+ chars | Resume only |
| Experience | ≥1 entry with company/position/duration | Resume only |
| Education | Optional, but if filled must be complete | Resume only |
| Skills | ≥3 items | Resume only |
| Job Title | Required if professional fields needed | Business card/Email sig |

### Error Handling
```typescript
const validateForm = (): boolean => {
  const newErrors: Partial<Record<keyof FormData, string>> = {}
  
  // Validate each field
  // ...
  
  setErrors(newErrors)
  return Object.keys(newErrors).length === 0
}
```

## UI Components

### Tab Navigation
- Professional tab (personal + professional info)
- Resume Details tab (summary, experience, education, skills)
- Only Resume Details tab shown for business card/email signature

### Form Sections
Each section uses:
- **Card** for grouping
- **Label** + **Input/Textarea** for fields
- **Alert** with lightbulb icon for helpful tips
- **Button** for dynamic add/remove actions

### Accordion for Experience/Education
- Collapsible entries for better readability with many items
- Icon indicates entry type (Briefcase for experience, GraduationCap for education)
- Close button (X) to remove entries

## State Management

### Form State
```typescript
const [formData, setFormData] = useState<FormData>({...})
const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({})
const [isValidating, setIsValidating] = useState(false)
```

### Updating Nested Arrays
```typescript
// Add experience
const addExperience = () => {
  setFormData((prev) => ({
    ...prev,
    experience: [...prev.experience, { company: "", position: "", duration: "", description: "" }],
  }))
}

// Remove experience
const removeExperience = (index: number) => {
  setFormData((prev) => ({
    ...prev,
    experience: prev.experience.filter((_, i) => i !== index),
  }))
}
```

### Updating Skills
```typescript
// Add skill
const addSkill = () => {
  if (skillInput.trim()) {
    setFormData((prev) => ({
      ...prev,
      skills: [...prev.skills, skillInput.trim()],
    }))
    setSkillInput("")
  }
}

// Remove skill
const removeSkill = (index: number) => {
  setFormData((prev) => ({
    ...prev,
    skills: prev.skills.filter((_, i) => i !== index),
  }))
}
```

## Navigation Flow

### Back Button
Returns to home page (document selection)

### Continue Button
1. Validates entire form
2. Saves to localStorage: `formData` 
3. Navigates to `/styles` page
4. Selected types passed via URL params

## Important Patterns

### Why localStorage?
- Preserves user data across page navigation
- Allows users to go back without losing progress
- Retrieved in next steps (styles, generate)

### Dynamic Field Visibility
Use `selectedTypes` to conditionally render sections:
```typescript
{needsResumeFields && <ResumeSections />}
{needsProfessionalFields && <ProfessionalSection />}
```

### Array Handling
Both `experience` and `education` are initialized with one empty entry to guide users.

## Common Tasks

### Adding a New Form Field
1. Add property to `FormData` interface in `lib/types.ts`
2. Add to initial state in `form/page.tsx`
3. Add input field in appropriate section
4. Add validation rule in `validateForm()`
5. Handle in generation step (if needed)

### Changing Validation Rules
1. Edit corresponding `validateField()` call in `validateForm()`
2. Add error message to `newErrors` object
3. Test both valid and invalid inputs

### Adding Required Experience/Education Fields
Modify the `ExperienceEntry` or `EducationEntry` interface, then:
1. Add input fields in accordion items
2. Update validation logic
3. Handle in AI generation prompts

## Common Gotchas

⚠️ **Experience/Education Not Persisting**: Ensure localStorage is cleared properly during development
```bash
localStorage.clear() // In browser console
```

⚠️ **Skills Array Empty**: Initial skill array is `[]` (empty), not with placeholder entries. Add logic to prevent empty submissions.

⚠️ **Email Validation**: Uses basic regex. Consider stricter validation if needed.

⚠️ **Nested State Updates**: Always use functional setState with spreads to avoid mutation issues.

## Testing Checklist
- [ ] All required fields validated
- [ ] Experience entries can be added/removed
- [ ] Education entries can be added/removed
- [ ] Skills can be added/removed (Enter key works)
- [ ] Form data saved to localStorage on continue
- [ ] Back button returns to home without losing data
- [ ] Conditional sections show/hide based on document types
- [ ] Error messages display correctly
- [ ] Phone validation works
- [ ] Email validation works
