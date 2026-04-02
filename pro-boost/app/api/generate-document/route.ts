import { together, GENERATION_MODEL, REASONING_DISABLED } from "@/lib/together-client"
import { type NextRequest, NextResponse } from "next/server"
import type { GenerateDocumentRequest, GenerateDocumentResponse, StyleType, DocumentType } from "@/lib/types"

export const runtime = "nodejs"
export const maxDuration = 300 // 5 minutes for Vercel/serverless

// Strict, reusable constraints to keep the model output consistent and safe
const STRICT_OUTPUT_CONSTRAINTS = `
OUTPUT REQUIREMENTS:
- Return ONLY a single complete HTML document string. No markdown. No code fences. No comments. No explanations.
- Use semantic HTML where appropriate.
- Use inline CSS (style attributes) only. Do NOT include <style> tags or external stylesheets.
- Do NOT include any <script> tags or JavaScript.
- Use web-safe system fonts only. Do NOT reference external fonts.
- Keep all colors as explicit HEX values. Do not use color names.
- Ensure sufficient color contrast for accessibility (WCAG AA where possible).
- Mobile-friendly: width 100%, readable on small screens.
- Avoid external images or assets. If avatars/placeholders are needed, use simple shapes with CSS only.
- Keep the HTML minimal, valid, and self-contained.
- The <title> element must describe the document: "{TYPE} - {STYLE} Style".
`

// Style-specific instructions for better differentiation
const getStyleInstructions = (style: StyleType, type: DocumentType) => {
  const instructions = {
    modern: {
      systemPrompt:
        "Clean, contemporary design with blue accents (#3B82F6), sans-serif fonts (Arial, Helvetica), minimalist layout with ample whitespace, subtle shadows, and rounded corners.",
      designElements:
        "Use blue gradient headers, card-based sections, modern typography, thin separators, and generous spacing. Incorporate chips/badges and subtle progress or rating visuals where appropriate."
    },
    classic: {
      systemPrompt:
        "Elegant, traditional design with dark neutrals (#1F2937) and high-contrast text, serif fonts (Times New Roman, Georgia), formal layout, and strong typographic hierarchy.",
      designElements:
        "Use understated borders, formal headers with small-caps or letter spacing, centered or left-aligned section titles, and classic spacing."
    },
    creative: {
      systemPrompt:
        "Colorful, innovative design with purple/violet gradients (#7C3AED, #A855F7), bold layouts, expressive headings, and playful accents.",
      designElements:
        "Use gradient backgrounds, asymmetric layouts, rounded elements, accent shapes (circles/curves), and vibrant callouts."
    },
    minimal: {
      systemPrompt:
        "Ultra-clean, simple design with monochrome palette (black #000000, gray #6B7280), abundant whitespace, Helvetica/Arial fonts, and restrained elements.",
      designElements:
        "Use thin dividers, tight grids, subtle weight contrast, and generous line-height with precise alignment."
    },
    corporate: {
      systemPrompt:
        "Professional, business-focused design with navy/indigo palette (#1E3A8A, #3730A3), conservative structure, and enterprise-appropriate typography.",
      designElements:
        "Use structured sections, clear headers, subtle borders, data-like blocks, and confidence-inspiring accents."
    },
    vibrant: {
      systemPrompt:
        "Energetic design with red/orange gradients (#DC2626, #EA580C), high contrast, bold callouts, and dynamic layout.",
      designElements:
        "Use high-contrast headers, diagonal or curved accents, pronounced buttons/badges, and attention-grabbing highlights."
    }
  }

  return (instructions as Record<StyleType, { systemPrompt: string; designElements: string }>)[style] || instructions.modern
}

// Explicit design tokens for resumes to force visual differences per style
function getResumeStyleTokens(style: StyleType) {
  const tokens = {
    modern: {
      fontStack: "Arial, Helvetica, sans-serif",
      headerBg: "#3B82F6",
      headerText: "#FFFFFF",
      text: "#111827",
      accent: "#2563EB",
      subtle: "#E5E7EB",
      sectionTitleCase: "uppercase" as const,
      cornerRadius: "12px",
      separator: "#CBD5E1"
    },
    classic: {
      fontStack: "'Times New Roman', Georgia, serif",
      headerBg: "#FFFFFF",
      headerText: "#1F2937",
      text: "#111827",
      accent: "#1F2937",
      subtle: "#D1D5DB",
      sectionTitleCase: "title" as const,
      cornerRadius: "0px",
      separator: "#9CA3AF"
    },
    creative: {
      fontStack: "Arial, Helvetica, sans-serif",
      headerBg: "linear-gradient(90deg, #7C3AED, #A855F7)",
      headerText: "#FFFFFF",
      text: "#111827",
      accent: "#7C3AED",
      subtle: "#EDE9FE",
      sectionTitleCase: "uppercase" as const,
      cornerRadius: "16px",
      separator: "#C4B5FD"
    },
    minimal: {
      fontStack: "Helvetica, Arial, sans-serif",
      headerBg: "#FFFFFF",
      headerText: "#111827",
      text: "#111827",
      accent: "#6B7280",
      subtle: "#E5E7EB",
      sectionTitleCase: "uppercase" as const,
      cornerRadius: "4px",
      separator: "#D1D5DB"
    },
    corporate: {
      fontStack: "Arial, Helvetica, sans-serif",
      headerBg: "#1E3A8A",
      headerText: "#FFFFFF",
      text: "#111827",
      accent: "#3730A3",
      subtle: "#DBEAFE",
      sectionTitleCase: "uppercase" as const,
      cornerRadius: "10px",
      separator: "#93C5FD"
    },
    vibrant: {
      fontStack: "Arial, Helvetica, sans-serif",
      headerBg: "linear-gradient(90deg, #DC2626, #EA580C)",
      headerText: "#FFFFFF",
      text: "#111827",
      accent: "#EA580C",
      subtle: "#FEE2E2",
      sectionTitleCase: "uppercase" as const,
      cornerRadius: "14px",
      separator: "#FCA5A5"
    }
  }

  return (tokens as Record<StyleType, {
    fontStack: string
    headerBg: string
    headerText: string
    text: string
    accent: string
    subtle: string
    sectionTitleCase: "uppercase" | "title"
    cornerRadius: string
    separator: string
  }>)[style]
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const { type, formData, style, evaluationContext }: GenerateDocumentRequest & { evaluationContext?: import("@/lib/evaluate/summary").EvaluationSummary } = await req.json()

    // Validate required environment variable
    if (!process.env.TOGETHER_API_KEY) {
      return NextResponse.json({ error: "Together AI API key not configured" }, { status: 500 })
    }

    const styleInstructions = getStyleInstructions(style, type)
    let prompt = ""
    let systemPrompt = ""

    // Build evaluation context string if provided
    let evaluationContextStr = ""
    if (evaluationContext && type === "resume") {
      evaluationContextStr = `

IMPORTANT - EVALUATION CONTEXT TO ADDRESS:
The user's resume was just evaluated with the following insights. You MUST incorporate these improvements:

OVERALL SCORE: ${evaluationContext.overallScore}/100 (${evaluationContext.readinessLevel})

KEY WEAKNESSES TO ADDRESS (focus on improving these areas):
${evaluationContext.topWeaknesses.map(w => `- ${w}`).join("\n")}

EXISTING STRENGTHS TO MAINTAIN:
${evaluationContext.topStrengths.map(s => `- ${s}`).join("\n")}

MISSING KEYWORDS TO INCLUDE (naturally integrate into skills/experience):
${evaluationContext.missingKeywords.map(k => `- ${k}`).join("\n")}

${evaluationContext.redFlags && evaluationContext.redFlags.length > 0 ? `CRITICAL ISSUES TO FIX:
${evaluationContext.redFlags.map(r => `- ${r}`).join("\n")}` : ""}

INSTRUCTIONS:
- When writing bullet points for experience, emphasize achievements and outcomes over duties
- Naturally integrate the missing keywords into the skills section and experience descriptions
- Use strong action verbs and quantify impact where possible (numbers, percentages, etc.)
- Fix any grammar, consistency, or clarity issues mentioned in the evaluation
- Ensure the resume is ATS-friendly with clear section headings and keyword placement
`
    }

    // Configure prompts based on document type with detailed, strict, style-specific instructions
    switch (type) {
      case "resume": {
        const tokens = getResumeStyleTokens(style)

        systemPrompt = `You are an expert resume writer and designer. Create an ATS-friendly, ${style} resume that is visually distinct yet professional.

CONTEXT STYLE: ${style.toUpperCase()}
${styleInstructions.systemPrompt}

DESIGN ELEMENTS:
${styleInstructions.designElements}

${STRICT_OUTPUT_CONSTRAINTS}

STRUCTURE & LAYOUT (A4 portrait):
- Page width: 100%; Maximum content width: 790px; Centered with padding 24px–32px.
- Section order: Header, Summary, Experience, Education, Skills, (optional) Links.
- Header: Name prominent; secondary line with role/contact links.
- Sections must have clear titles and spacing. Use consistent spacing scale (e.g., 8/12/16/24px).
- Use bullet points for achievements; quantify impact when possible.
- Use only web-safe fonts (preferred: Arial, Helvetica, Georgia, Times New Roman depending on style).
- No images required. Use CSS-only shapes if decorative accents are needed.
- Colors must follow the style palette indicated below using HEX values only.

MANDATORY STYLE TOKENS (MUST APPLY VIA INLINE STYLE ATTRIBUTES ONLY):
- fontStack: ${tokens.fontStack}
- headerBg: ${tokens.headerBg}
- headerText: ${tokens.headerText}
- text: ${tokens.text}
- accent: ${tokens.accent}
- subtle: ${tokens.subtle}
- separator: ${tokens.separator}
- cornerRadius: ${tokens.cornerRadius}
- sectionTitleCase: ${tokens.sectionTitleCase}

APPLICATION RULES:
- Wrap the page content in a centered container (max-width ~790px) and set font-family: ${tokens.fontStack}; color: ${tokens.text}.
- Create a top header bar using background: ${tokens.headerBg}; color: ${tokens.headerText}; border-radius: ${tokens.cornerRadius}.
- Apply section headings in ${tokens.sectionTitleCase === "uppercase" ? "UPPERCASE" : "Title Case"} with color: ${tokens.accent}.
- Use separators as thin borders or lines colored ${tokens.separator} between sections.
- Use subtle backgrounds (${tokens.subtle}) for badges or chips when appropriate.
- All colors and spacing must be set inline per element.
- Do NOT output identical layout across styles; each style must be visually distinct according to tokens.
`

        const expJson = JSON.stringify(formData.experience || [])
        const eduJson = JSON.stringify(formData.education || [])
        const skillsList = (formData.skills || []).join(", ")

        prompt = `Produce a complete HTML document for a professional resume.

DATA:
- Name: ${formData.fullName || "John Doe"}
- Email: ${formData.email || "john@example.com"}
- Phone: ${formData.phone || "+1 (555) 123-4567"}
- Location: ${formData.address || "New York, NY"}
- Website: ${formData.website || ""}
- LinkedIn: ${formData.linkedin || ""}
- Professional Summary: ${formData.professionalSummary || "Experienced professional seeking new opportunities"}
- Experience (JSON): ${expJson}
- Education (JSON): ${eduJson}
- Skills: ${skillsList || "Communication, Leadership, Problem Solving"}
${evaluationContextStr}

RENDERING RULES:
- Create a visually distinct ${style} header with name and role emphasized using the headerBg and headerText tokens.
- For each experience item, render: company, position, duration, and 3–5 concise bullet achievements.
- For education items, include institution, degree, and year.
- Render skills as grouped pills or comma-separated list consistent with ${style} using the subtle/accent tokens.
- Ensure ATS readability: avoid tables except for clean layout in contact header; prefer lists and semantic tags.
- No markdown, no comments, inline CSS only, no <style>, no scripts, no external links or fonts.
- Title element: "resume - ${style} Style".
`
        break
      }

      case "business-card": {
        systemPrompt = `You are a professional brand/print designer. Create a ${style} business card layout for on-screen preview (not to-scale print), using inline CSS only.

CONTEXT STYLE: ${style.toUpperCase()}
${styleInstructions.systemPrompt}

DESIGN ELEMENTS:
${styleInstructions.designElements}

${STRICT_OUTPUT_CONSTRAINTS}

SIZE & LAYOUT (screen preview):
- Card container: 1050x600px (approximate 3.5"x2" at 300dpi) within a centered page; use CSS to center with subtle background.
- Include safe area padding (at least 36px inside the card edge).
- Prominent name and role; company branding consistent with ${style}.
- Provide front-face only (single card face), visually balanced.
- Avoid external assets; use CSS shapes if logos are needed.
`

        prompt = `Produce a complete HTML document containing a single centered business card preview.

DATA:
- Name: ${formData.fullName || "John Doe"}
- Job Title: ${formData.jobTitle || "Professional"}
- Company: ${formData.company || "Company Inc."}
- Email: ${formData.email || "john@example.com"}
- Phone: ${formData.phone || "+1 (555) 123-4567"}
- Website: ${formData.website || ""}
- LinkedIn: ${formData.linkedin || ""}

RENDERING RULES:
- Card size: 1050x600px; rounded corners (e.g., 20px) if suitable for ${style}.
- Use ${style} palette and typography. All colors as HEX.
- Lay out name/role hierarchy, contact details, and company name with clear alignment.
- Provide a subtle page background and shadow under the card for depth.
- Inline CSS only; no <style>, no scripts, no external fonts.
- Title element: "business-card - ${style} Style".
`
        break
      }

      case "email-signature": {
        systemPrompt = `You are an expert in email-compatible signatures. Create a compact, ${style} email signature using only HTML with inline styles.

CONTEXT STYLE: ${style.toUpperCase()}
${styleInstructions.systemPrompt}

DESIGN ELEMENTS:
${styleInstructions.designElements}

${STRICT_OUTPUT_CONSTRAINTS}

EMAIL COMPATIBILITY:
- Use table-based layout for maximum compatibility when necessary.
- No <style> tags, no scripts, no external fonts, no CSS animations.
- Width should be <= 600px; support light/dark backgrounds gracefully.
- All spacing via inline style attributes; use cellpadding/cellspacing if using tables.
- Avoid background images. Prefer solid colors and borders.
`

        prompt = `Produce a complete HTML document containing only an email signature block.

DATA:
- Name: ${formData.fullName || "John Doe"}
- Job Title: ${formData.jobTitle || "Professional"}
- Company: ${formData.company || "Company Inc."}
- Department: ${formData.department || ""}
- Email: ${formData.email || "john@example.com"}
- Phone: ${formData.phone || "+1 (555) 123-4567"}
- Website: ${formData.website || ""}
- LinkedIn: ${formData.linkedin || ""}

RENDERING RULES:
- Overall width <= 600px. Use inline styles only. High contrast. All colors as HEX.
- Clear hierarchy for name, role, company; include contact links as clickable mailto/tel/http.
- Include minimal separators (borders or subtle lines) consistent with ${style}.
- Title element: "email-signature - ${style} Style".
`
        break
      }

      default:
        return NextResponse.json({ error: "Invalid document type" }, { status: 400 })
    }

    console.log(`Generating ${type} - ${style} style`)

    const result = await together.chat.completions.create({
      model: GENERATION_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 4096,
      ...REASONING_DISABLED,
    } as any) as Awaited<ReturnType<typeof together.chat.completions.create>>

    // Qwen3.5 thinking models may put output in `reasoning` instead of `content`
    let content = ((result as any).choices[0]?.message?.content
      || (result as any).choices[0]?.message?.reasoning
      || "").trim()

    // Remove any markdown code blocks or fences
    content = content.replace(/```html\n?/gi, "").replace(/```\n?/g, "")

    // Strip disallowed tags and externals to enforce constraints
    content = content
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<link[^>]*rel=["']?stylesheet["']?[^>]*>/gi, "")
      .replace(/@import[^;]*;/gi, "")

    // Ensure we have a complete HTML document
    if (!content.includes("<!DOCTYPE html>") && !content.match(/<html[\s>]/i)) {
      content = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${type} - ${style} Style</title>
</head>
<body style="margin:0;padding:0;">
  ${content}
</body>
</html>`
    }

    console.log(`Generated ${style} ${type} content length: ${content.length}`)

    return NextResponse.json({
      content,
      type,
      style,
      variation: 1,
    })
  } catch (error) {
    console.error("Generation error:", error)

    const errorMessage = error instanceof Error ? error.message : "Unknown error"

    // Detect quota errors for better messaging
    const isQuotaError = errorMessage.includes("quota") || errorMessage.includes("limit")

    // Return error status code instead of fallback content
    return NextResponse.json({
      error: isQuotaError
        ? "API quota exceeded. Please check your billing details or try again later."
        : `Generation failed: ${errorMessage}`,
      quotaExceeded: isQuotaError,
    }, { status: isQuotaError ? 503 : 500 })
  }
}
