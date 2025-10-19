# Domain 6: Document Download & Generation Results

## Overview
The Document Download & Generation Results phase is where users receive their generated documents. After successful payment, the AI generates all selected documents in all chosen styles, and users can view and download each one.

## Files Involved
- **`app/generate/page.tsx`**: Generation and download UI (738 lines)
- **`lib/types.ts`**: `GeneratedFile` type definition

## Data Structures

### GeneratedFile Interface
```typescript
export interface GeneratedFile {
  id: string                  // Unique ID (e.g., "resume-modern")
  type: DocumentType          // Document type
  style: StyleType            // Style variant
  variation: number           // Always 1 (single per style)
  filename: string            // For download (e.g., "resume-modern.html")
  content: string             // Raw HTML or PDF content
  format: "pdf" | "html"      // File format
  size: string                // Human-readable size (e.g., "45 KB")
}
```

## Generation Flow

### Initialization
```typescript
useEffect(() => {
  // Retrieve saved data from previous steps
  const savedStyles = localStorage.getItem("selectedStyles")
  const savedFormData = localStorage.getItem("formData")
  
  if (savedStyles) setSelectedStyles(JSON.parse(savedStyles))
  if (savedFormData) setFormData(JSON.parse(savedFormData))
}, [])

// Start generation when data is loaded
useEffect(() => {
  if (formData && selectedStyles.length > 0 && !generationStartedRef.current) {
    generationStartedRef.current = true
    startGeneration()
  }
}, [formData, selectedStyles])
```

### Generation Loop
```typescript
const startGeneration = useCallback(async () => {
  const totalFiles = selectedTypes.length * selectedStyles.length
  let completedFiles = 0
  
  for (const type of selectedTypes) {
    for (const style of selectedStyles) {
      // Update UI
      setCurrentStep(`Generating ${type} - ${style}`)
      
      try {
        // Call generation API
        const response = await fetch("/api/generate-document", {
          method: "POST",
          body: JSON.stringify({ type, formData, style })
        })
        
        const { content, error } = await response.json()
        
        if (error) {
          setError(`Failed to generate ${type} in ${style} style`)
          continue
        }
        
        // Create file object
        const file: GeneratedFile = {
          id: `${type}-${style}`,
          type,
          style,
          variation: 1,
          filename: `${type}-${style}.${getExtension(type)}`,
          content,
          format: type === "resume" ? "pdf" : "html",
          size: calculateSize(content)
        }
        
        // Store file
        setGeneratedFiles(prev => [...prev, file])
        
        // Update progress
        completedFiles++
        setProgress((completedFiles / totalFiles) * 100)
        
      } catch (error) {
        setError(`Error generating ${type}`)
      }
    }
  }
  
  // Mark complete
  setIsComplete(true)
})
```

## UI Layout

### Generation Status Section (While Generating)

```tsx
<Card>
  <CardHeader>
    <CardTitle>Generating Your Documents</CardTitle>
  </CardHeader>
  <CardContent className="space-y-4">
    {/* Progress bar */}
    <Progress value={progress} className="h-2" />
    
    {/* Current step description */}
    <div className="flex items-center gap-2">
      <Loader2 className="animate-spin" />
      <span>{currentStep}</span>
    </div>
    
    {/* Progress text */}
    <p className="text-sm text-gray-600">
      {completedCount} of {totalCount} documents generated
    </p>
  </CardContent>
</Card>
```

### Results Section (After Generation)

#### Success View
```tsx
<div className="space-y-6">
  <div className="text-center">
    <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
    <h1 className="text-3xl font-bold">Documents Ready!</h1>
    <p className="text-gray-600">All {generatedFiles.length} documents generated successfully</p>
  </div>
  
  {/* File list below */}
</div>
```

#### Error View
```tsx
{error && (
  <Alert variant="destructive">
    <AlertCircle className="h-4 w-4" />
    <AlertDescription>{error}</AlertDescription>
  </Alert>
)}
```

### Document Cards

Each generated file displayed as a card:

```tsx
<Card key={file.id} className="hover:shadow-lg transition-shadow">
  <CardHeader>
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        {/* Icon based on type */}
        <FileText className="h-5 w-5" />
        
        <div>
          <CardTitle className="capitalize">
            {file.type.replace("-", " ")} - {styles[file.style]}
          </CardTitle>
          <CardDescription>{file.size}</CardDescription>
        </div>
      </div>
      
      {/* Download button */}
      <Button onClick={() => downloadFile(file)}>
        <Download className="h-4 w-4 mr-2" />
        Download
      </Button>
    </div>
  </CardHeader>
</Card>
```

### Grouping by Document Type

Files organized by category for clarity:

```
┌─ Resume
│  ├─ Resume - Modern (45 KB) [Download]
│  ├─ Resume - Classic (48 KB) [Download]
│  └─ Resume - Creative (52 KB) [Download]
│
├─ Business Card
│  ├─ Business Card - Modern (8 KB) [Download]
│  └─ Business Card - Vibrant (9 KB) [Download]
│
└─ Email Signature
   └─ Email Signature - Modern (12 KB) [Download]
```

## Download Implementation

### Download Function
```typescript
const downloadFile = (file: GeneratedFile) => {
  // Create blob from content
  const blob = new Blob([file.content], {
    type: file.format === "pdf" ? "application/pdf" : "text/html"
  })
  
  // Create download link
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = file.filename
  
  // Trigger download
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  
  // Cleanup
  window.URL.revokeObjectURL(url)
}
```

### File Formats

| Type | Format | MIME Type | Extension |
|------|--------|-----------|-----------|
| Resume | PDF | `application/pdf` | `.pdf` |
| Business Card | HTML | `text/html` | `.html` |
| Email Signature | HTML | `text/html` | `.html` |

## Preview Functionality

### Embedded Preview (HTML Files)

For business cards and email signatures, can display inline:

```tsx
<div className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-900">
  <iframe
    srcDoc={file.content}
    className="w-full h-96 border rounded"
    title={`Preview: ${file.filename}`}
  />
</div>
```

### Why iframe?
- Isolates HTML content from main page
- Prevents styles from affecting page
- Safe to display untrusted/generated HTML

### PDF Preview

Resumes (PDF format) could use:
- Download button (users open in PDF reader)
- Embedded PDF viewer (pdfjs or similar)
- Simple link to download

## Progress Tracking

### Progress Formula
```typescript
const progress = (completedFiles / totalFiles) * 100
```

Example:
- Selected: Resume + Business Card (2 types)
- Styles: Modern + Classic + Creative (3 styles)
- Total generations: 2 × 3 = 6
- After 3 completed: (3/6) × 100 = 50%

### Current Step Display
```typescript
setCurrentStep(
  `Generating ${documentOptions[type].title} - ${styles[style]}`
)
```

Displays as:
- "Generating Resume - Modern"
- "Generating Business Card - Classic"
- etc.

## State Management

### Generation State
```typescript
const [selectedTypes, setSelectedTypes] = useState<DocumentType[]>([])
const [selectedStyles, setSelectedStyles] = useState<StyleType[]>([])
const [formData, setFormData] = useState<FormData | null>(null)
const [generatedFiles, setGeneratedFiles] = useState<GeneratedFile[]>([])
const [progress, setProgress] = useState(0)
const [currentStep, setCurrentStep] = useState("")
const [isComplete, setIsComplete] = useState(false)
const [error, setError] = useState<string | null>(null)

// Prevent duplicate generation attempts
const generationStartedRef = useRef(false)
```

## Error Recovery

### Partial Failure Handling
If some generations fail but others succeed:
- Display success message for completed files
- Show error alert for failed ones
- Allow user to:
  - Retry failed generations
  - Download successful ones anyway
  - Go back to modify and try again

### Retry Logic
```typescript
const handleRetry = async () => {
  // Clear previous error
  setError(null)
  
  // Find files that weren't generated
  const failedTypes = selectedTypes.filter(
    type => !generatedFiles.some(f => f.type === type)
  )
  
  // Regenerate failed ones
  // ...
}
```

## Navigation Options

After Generation Complete:

1. **Download All** (Future feature)
   - Package all files as ZIP
   - Single download action

2. **Start Over**
   - Return to home page
   - Clear localStorage
   - Start new workflow

3. **Edit & Regenerate**
   - Go back to form
   - Modify data
   - Keep selected styles
   - Regenerate

## Performance Considerations

### Why Sequential Generation?
Current implementation generates documents one at a time. Could be parallelized:

```typescript
// Current: Sequential (safe, predictable)
for (const type of selectedTypes) {
  for (const style of selectedStyles) {
    await generateOne()
  }
}

// Potential: Parallel (faster, more resource intensive)
const promises = selectedTypes.flatMap(type =>
  selectedStyles.map(style =>
    generateOne(type, style)
  )
)
await Promise.all(promises)
```

Current choice: Sequential preserves UX clarity and prevents overwhelming the API.

### File Size Calculation
```typescript
const calculateSize = (content: string): string => {
  const bytes = new Blob([content]).size
  
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
```

## Important Patterns

### One-Time Generation (useRef)
```typescript
const generationStartedRef = useRef(false)

// In useEffect
if (!generationStartedRef.current) {
  generationStartedRef.current = true
  startGeneration()
}
```

**Why?** Prevents React from triggering generation twice in development (StrictMode). Essential for avoiding duplicate API calls.

### Automatic Cleanup
```typescript
// Cleanup blob URLs
window.URL.revokeObjectURL(url)
```

**Why?** Prevents memory leaks when many downloads happen.

## Common Tasks

### Adding Bulk Download
1. Create ZIP file from all generated files:
```typescript
import JSZip from 'jszip'

const downloadAll = async () => {
  const zip = new JSZip()
  generatedFiles.forEach(file => {
    zip.file(file.filename, file.content)
  })
  const blob = await zip.generateAsync({ type: 'blob' })
  downloadFile({ filename: 'documents.zip', content: blob })
}
```

2. Add button to UI
3. Test with multiple files

### Modifying File Naming
```typescript
// Current
filename: `${type}-${style}.${ext}`
// Example: "resume-modern.html"

// Alternative with timestamps
filename: `${type}-${style}-${Date.now()}.${ext}`
// Example: "resume-modern-1729165234845.html"

// Alternative with user name
filename: `${formData.fullName}-${type}-${style}.${ext}`
// Example: "John-Doe-resume-modern.html"
```

### Exporting as Different Formats
Add PDF export for business cards:
1. Add PDF library (pdfkit, html2pdf)
2. In generation loop, check type
3. Convert HTML to PDF if needed
4. Store as PDF format

## Testing Checklist
- [ ] Generation starts automatically after payment
- [ ] Progress bar updates
- [ ] All documents generate successfully
- [ ] File sizes calculated correctly
- [ ] Download button works for each file
- [ ] Downloaded files have correct extensions
- [ ] HTML files open correctly in browser
- [ ] PDF files open correctly in reader
- [ ] Error messages show if generation fails
- [ ] Can retry after error
- [ ] Back to home button works
- [ ] localStorage cleared appropriately
- [ ] Mobile layout responsive
- [ ] Dark mode styling correct

## Important Gotchas

⚠️ **Double Generation**: React StrictMode calls effects twice in dev. Use `useRef` flag to prevent duplicate API calls.

⚠️ **Memory Leaks**: Always revoke blob URLs:
```typescript
window.URL.revokeObjectURL(url) // Don't forget this!
```

⚠️ **File Naming Conflicts**: If user downloads same file twice, browser may append (1) to filename. Consider timestamp or version.

⚠️ **Timeout on Slow Connections**: Generation API might timeout if very slow. Consider increasing timeout or adding progress updates.

⚠️ **localStorage Dependency**: All previous steps' data in localStorage must be valid. Add fallback defaults if missing:
```typescript
const formData = localStorage.getItem("formData") 
  ? JSON.parse(localStorage.getItem("formData")!) 
  : getDefaultFormData()
```
