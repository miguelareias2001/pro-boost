import { google } from "@ai-sdk/google"
import { generateText } from "ai"
import { type NextRequest, NextResponse } from "next/server"
import type { GenerateDocumentRequest, GenerateDocumentResponse } from "@/lib/types"

export async function POST(req: NextRequest): Promise<NextResponse<GenerateDocumentResponse>> {
  try {
    const { type, formData, style, variation }: GenerateDocumentRequest = await req.json()

    // Validate required environment variable
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json({ error: "Google API key not configured" }, { status: 500 })
    }

    let prompt = ""
    let systemPrompt = ""

    // Configure prompts based on document type
    switch (type) {
      case "resume":
        systemPrompt = `You are an expert resume writer and career consultant. 
        Create a professional resume in ${style} style using the provided information. 
        This is variation ${variation} - make it unique while maintaining professional quality.
        Focus on ATS-friendly formatting and compelling content.
        Return ONLY clean, well-formatted HTML content with inline CSS styling. Do not include any markdown formatting, explanations, or code blocks.`

        prompt = `Create a professional resume with the following information:
        Name: ${formData.fullName || "John Doe"}
        Email: ${formData.email || "john@example.com"}
        Phone: ${formData.phone || "+1 (555) 123-4567"}
        Address: ${formData.address || "New York, NY"}
        Website: ${formData.website || ""}
        LinkedIn: ${formData.linkedin || ""}
        
        Professional Summary: ${formData.professionalSummary || "Experienced professional seeking new opportunities"}
        
        Work Experience: ${JSON.stringify(formData.experience || [])}
        
        Education: ${JSON.stringify(formData.education || [])}
        
        Skills: ${(formData.skills || []).join(", ") || "Communication, Leadership, Problem Solving"}
        
        Create a complete HTML document with proper structure, inline CSS styling, and professional formatting. Make it ${style} style and ensure it's variation ${variation} with unique layout and design elements.`
        break

      case "business-card":
        systemPrompt = `You are a professional graphic designer specializing in business cards. 
        Create a business card in ${style} style using the provided information.
        This is variation ${variation} - be creative but maintain professionalism.
        Return ONLY clean HTML/CSS code with inline styling. Do not include any markdown formatting, explanations, or code blocks.`

        prompt = `Create a business card with the following information:
        Name: ${formData.fullName || "John Doe"}
        Job Title: ${formData.jobTitle || "Professional"}
        Company: ${formData.company || "Company Inc."}
        Email: ${formData.email || "john@example.com"}
        Phone: ${formData.phone || "+1 (555) 123-4567"}
        Website: ${formData.website || ""}
        LinkedIn: ${formData.linkedin || ""}
        
        Create a complete HTML document with inline CSS that displays as a business card. Make it ${style} style and ensure it's variation ${variation} with unique design elements. The card should be visually appealing and print-ready with proper dimensions (3.5" x 2" or 89mm x 51mm).`
        break

      case "email-signature":
        systemPrompt = `You are an expert in professional email signatures.
        Create an email signature in ${style} style using the provided information.
        This is variation ${variation} - vary the layout but maintain professionalism.
        Return ONLY clean HTML code with inline CSS styling. Do not include any markdown formatting, explanations, or code blocks.`

        prompt = `Create an email signature with the following information:
        Name: ${formData.fullName || "John Doe"}
        Job Title: ${formData.jobTitle || "Professional"}
        Company: ${formData.company || "Company Inc."}
        Department: ${formData.department || ""}
        Email: ${formData.email || "john@example.com"}
        Phone: ${formData.phone || "+1 (555) 123-4567"}
        Website: ${formData.website || ""}
        LinkedIn: ${formData.linkedin || ""}
        
        Create a complete HTML email signature with inline CSS styling that's compatible with email clients. Make it ${style} style and ensure it's variation ${variation} with unique layout elements. Keep it professional and compact.`
        break

      default:
        return NextResponse.json({ error: "Invalid document type" }, { status: 400 })
    }

    console.log(`Generating ${type} - ${style} - variation ${variation}`)

    const result = await generateText({
      model: google("gemini-1.5-pro"),
      system: systemPrompt,
      prompt: prompt,
      maxTokens: 3000,
      temperature: 0.7,
    })

    // Clean up the response to ensure it's valid HTML
    let content = result.text.trim()

    // Remove any markdown code blocks if they exist
    content = content.replace(/```html\n?/g, "").replace(/```\n?/g, "")

    // Ensure we have a complete HTML document
    if (!content.includes("<!DOCTYPE html>") && !content.includes("<html")) {
      content = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${type} - ${style} - Variation ${variation}</title>
</head>
<body>
    ${content}
</body>
</html>`
    }

    console.log(`Generated content length: ${content.length}`)

    return NextResponse.json({
      content: content,
      type: type,
      style: style,
      variation: variation,
    })
  } catch (error) {
    console.error("Generation error:", error)

    // Return a fallback HTML content if generation fails
    const fallbackContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Document Generation Error</title>
    <style>
        body { font-family: Arial, sans-serif; padding: 40px; text-align: center; }
        .error { color: #dc3545; background: #f8d7da; padding: 20px; border-radius: 5px; }
    </style>
</head>
<body>
    <div class="error">
        <h2>Generation Error</h2>
        <p>Unable to generate document content. Please try again.</p>
        <p><small>Error: ${error instanceof Error ? error.message : "Unknown error"}</small></p>
    </div>
</body>
</html>`

    return NextResponse.json({
      content: fallbackContent,
      error: error instanceof Error ? error.message : "Unknown error",
    })
  }
}
