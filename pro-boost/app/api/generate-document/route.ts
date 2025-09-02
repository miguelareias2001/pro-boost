import { google } from "@ai-sdk/google"
import { generateText } from "ai"
import { type NextRequest, NextResponse } from "next/server"
import type { GenerateDocumentRequest, GenerateDocumentResponse } from "@/lib/types"

// Style-specific instructions for better differentiation
const getStyleInstructions = (style: StyleType, type: DocumentType) => {
  const instructions = {
    modern: {
      systemPrompt: "Clean, contemporary design with blue accents (#3B82F6), sans-serif fonts (Arial, Helvetica), minimalist layout with plenty of white space, subtle shadows, and rounded corners.",
      designElements: "Use blue gradient headers, card-based layouts, modern typography, subtle borders, and clean spacing. Incorporate modern UI elements like progress bars or badges where appropriate."
    },
    classic: {
      systemPrompt: "Elegant, traditional design with dark colors (#1F2937), serif fonts (Times New Roman, Georgia), professional conservative styling, formal layout, and structured sections.",
      designElements: "Use traditional formatting, formal headers, centered text for titles, classic borders, conservative color palette, and professional spacing. Emphasize hierarchy with font weights."
    },
    creative: {
      systemPrompt: "Colorful, innovative design with purple/violet gradients (#7C3AED, #A855F7), modern fonts, bold creative layouts, vibrant backgrounds, and artistic elements.",
      designElements: "Use gradient backgrounds, creative color combinations, rounded design elements, modern layouts, colorful accents, and innovative typography. Include visual elements like circles or creative shapes."
    },
    minimal: {
      systemPrompt: "Ultra-clean, simple design with monochrome colors (black #000000, gray #6B7280), lots of white space, Helvetica fonts, minimal elements, and focused content.",
      designElements: "Use minimal styling, lots of whitespace, simple typography, clean lines, monochrome palette, and focus on content over decoration. Keep elements sparse and well-spaced."
    },
    corporate: {
      systemPrompt: "Professional, business-focused design with navy blue colors (#1E3A8A, #3730A3), formal layout, conservative typography, and enterprise-appropriate styling.",
      designElements: "Use corporate blue colors, structured layouts, professional headers, formal typography, business-appropriate spacing, and conservative design elements. Emphasize professionalism and trust."
    },
    vibrant: {
      systemPrompt: "Energetic, dynamic design with red/orange gradients (#DC2626, #EA580C), high contrast, bold colors, eye-catching elements, and energetic layouts.",
      designElements: "Use vibrant color schemes, high contrast elements, bold gradients, energetic typography, dynamic layouts, and attention-grabbing visual elements. Create visual impact and energy."
    }
  }
  
  return instructions[style] || instructions.modern
}

export async function POST(req: NextRequest): Promise<NextResponse<GenerateDocumentResponse>> {
  try {
    const { type, formData, style }: GenerateDocumentRequest = await req.json()

    // Validate required environment variable
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json({ error: "Google API key not configured" }, { status: 500 })
    }

    const styleInstructions = getStyleInstructions(style, type)
    let prompt = ""
    let systemPrompt = ""

    // Configure prompts based on document type with detailed style-specific instructions
    switch (type) {
      case "resume":
        systemPrompt = `You are an expert resume writer and career consultant specializing in ${style} design. 
        Create a professional resume using the provided information with these specific style requirements:
        
        STYLE: ${style.toUpperCase()}
        ${styleInstructions.systemPrompt}
        
        DESIGN REQUIREMENTS:
        ${styleInstructions.designElements}
        
        IMPORTANT: Return ONLY clean, well-formatted HTML content with comprehensive inline CSS styling. 
        Make the design visually distinct and immediately recognizable as ${style} style.
        Do not include any markdown formatting, explanations, or code blocks.
        Focus on ATS-friendly formatting while maintaining the unique ${style} aesthetic.`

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
        
        Create a complete HTML document with proper structure and comprehensive inline CSS styling that perfectly embodies the ${style} aesthetic. 
        The design must be immediately recognizable as ${style} style with unique colors, typography, layout, and visual elements specific to this style.`
        break

      case "business-card":
        systemPrompt = `You are a professional graphic designer specializing in ${style} business card design. 
        Create a business card using the provided information with these specific style requirements:
        
        STYLE: ${style.toUpperCase()}
        ${styleInstructions.systemPrompt}
        
        DESIGN REQUIREMENTS:
        ${styleInstructions.designElements}
        
        IMPORTANT: Return ONLY clean HTML/CSS code with comprehensive inline styling. 
        Make the design visually distinct and immediately recognizable as ${style} style.
        The card should be print-ready with proper dimensions and maintain professionalism.
        Do not include any markdown formatting, explanations, or code blocks.`

        prompt = `Create a business card with the following information:
        Name: ${formData.fullName || "John Doe"}
        Job Title: ${formData.jobTitle || "Professional"}
        Company: ${formData.company || "Company Inc."}
        Email: ${formData.email || "john@example.com"}
        Phone: ${formData.phone || "+1 (555) 123-4567"}
        Website: ${formData.website || ""}
        LinkedIn: ${formData.linkedin || ""}
        
        Create a complete HTML document with comprehensive inline CSS that displays as a business card in the ${style} style. 
        The design must be visually distinct with colors, layout, and visual elements that perfectly represent the ${style} aesthetic.
        Dimensions should be appropriate for business cards (3.5" x 2" or 89mm x 51mm).`
        break

      case "email-signature":
        systemPrompt = `You are an expert in professional email signatures specializing in ${style} design.
        Create an email signature using the provided information with these specific style requirements:
        
        STYLE: ${style.toUpperCase()}
        ${styleInstructions.systemPrompt}
        
        DESIGN REQUIREMENTS:
        ${styleInstructions.designElements}
        
        IMPORTANT: Return ONLY clean HTML code with comprehensive inline CSS styling that's email-client compatible. 
        Make the design visually distinct and immediately recognizable as ${style} style.
        Keep it professional, compact, and email-friendly.
        Do not include any markdown formatting, explanations, or code blocks.`

        prompt = `Create an email signature with the following information:
        Name: ${formData.fullName || "John Doe"}
        Job Title: ${formData.jobTitle || "Professional"}
        Company: ${formData.company || "Company Inc."}
        Department: ${formData.department || ""}
        Email: ${formData.email || "john@example.com"}
        Phone: ${formData.phone || "+1 (555) 123-4567"}
        Website: ${formData.website || ""}
        LinkedIn: ${formData.linkedin || ""}
        
        Create a complete HTML email signature with comprehensive inline CSS styling that perfectly embodies the ${style} aesthetic. 
        The design must be immediately recognizable as ${style} style with unique colors, typography, and layout elements.
        Ensure compatibility with email clients while maintaining the distinct ${style} visual identity.`
        break

      default:
        return NextResponse.json({ error: "Invalid document type" }, { status: 400 })
    }

    console.log(`Generating ${type} - ${style} style`)

    const result = await generateText({
      model: google("gemini-1.5-pro"),
      system: systemPrompt,
      prompt: prompt,
      maxTokens: 4000, // Increased for more detailed styling
      temperature: 0.8, // Slightly higher for more creative output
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
    <title>${type} - ${style} Style</title>
</head>
<body>
    ${content}
</body>
</html>`
    }

    console.log(`Generated ${style} ${type} content length: ${content.length}`)

    return NextResponse.json({
      content: content,
      type: type,
      style: style,
      variation: 1, // Always return 1 since we're only generating one variation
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
