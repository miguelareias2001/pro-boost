import sanitizeHtml from "sanitize-html"
import { GENERATION_MODEL, chatWithLogging, stripReasoningBlocks } from "@/lib/ai-client"
import type { EvaluationSummary } from "@/lib/evaluate/summary"
import type { FormData } from "@/lib/types"
import { SANITIZE_CONFIG } from "@/lib/sanitize-config"
import { CRITERION_FIX_TEMPLATES, CRITERIA_WEIGHTS } from "@/lib/workflow/shared-templates"
import { logInfo, logWarn } from "@/lib/logger"

/**
 * Builds the deterministic profile-photo block. The photo is positioned
 * absolutely in the top-right corner of the page so its placement NEVER depends
 * on the model's CSS — `float:right` (which the model used to emit) is silently
 * ignored inside `display:flex` headers, which is exactly why the photo landed
 * in the wrong spot. Anchored to <body> (forced position:relative below), this
 * lands cleanly in the header's top-right regardless of the chosen style.
 * Built post-sanitize, so the rgba shadow and data: URI survive untouched.
 */
/**
 * Only data:image/(jpeg|png|webp);base64,<base64> is accepted. The URI is
 * interpolated raw into an <img src> AFTER sanitize-html runs, so this regex is
 * the sole guard against attribute-breakout / script injection via the photo
 * field (the rendered resume is displayed in an iframe srcDoc, which executes
 * scripts). Anything else — svg payloads, quoted breakout, oversized blobs — is
 * rejected and the photo is dropped.
 */
const PHOTO_DATA_URI_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/
const MAX_PHOTO_DATA_URI_LEN = 350_000

function buildPhotoBlock(photoDataUri: string): string | null {
  if (!PHOTO_DATA_URI_RE.test(photoDataUri) || photoDataUri.length > MAX_PHOTO_DATA_URI_LEN) {
    return null
  }
  // The PDF renderer's "fill the page" pass applies `body > * { flex:1 0 auto;
  // min-height:100% }` to every direct body child. position:absolute exempts this
  // div from the flex flow, but min-height:100% would still stretch the 92px photo
  // to full page height — so the sizing is locked with inline !important, which
  // outranks the renderer's stylesheet !important rules in the cascade.
  return (
    `<div style="position:absolute !important;top:28px;right:28px;` +
    `width:92px !important;height:92px !important;min-height:0 !important;max-height:92px !important;` +
    `flex:0 0 auto !important;border-radius:50%;overflow:hidden;border:3px solid #ffffff;` +
    `box-shadow:0 2px 8px rgba(0,0,0,0.25);z-index:100;box-sizing:border-box;">` +
    `<img src="${photoDataUri}" alt="Profile" ` +
    `style="width:100%;height:100%;object-fit:cover;display:block;"></div>`
  )
}

/** Ensures a <body ...> attribute string carries position:relative so the
 *  absolutely-positioned photo anchors to the page, not to some ancestor. */
function ensureRelativeBody(attrs: string): string {
  const styleMatch = attrs.match(/style\s*=\s*(["'])([\s\S]*?)\1/i)
  if (styleMatch) {
    if (/position\s*:/i.test(styleMatch[2])) return attrs // respect explicit positioning
    const merged = `position:relative;${styleMatch[2].trim()}`
    return attrs.replace(styleMatch[0], `style="${merged}"`)
  }
  return `${attrs} style="position:relative;"`
}

/** Post-process raw AI output: strip code fences, sanitize HTML, inject photo, wrap in HTML shell if missing. */
function postprocessAiOutput(raw: string, lang: string, photoDataUri?: string): string {
  let processed = raw.replace(/```html\n?/gi, "").replace(/```\n?/g, "")
  // sanitize-html strips HTML comments, which would drop the <!-- resume-style: X -->
  // marker the model emits. Capture it from the raw output and re-inject after sanitizing
  // so the validator/telemetry can read the chosen style.
  const styleRe = /<!--\s*resume-style:\s*(modern|classic|minimal|corporate|vibrant)\s*-->/i
  const styleComment = processed.match(styleRe)?.[0]
  processed = sanitizeHtml(processed, SANITIZE_CONFIG)
  // Guarantee a valid style marker survives. Without this, corrective/fallback passes
  // that drop the comment fail validation and trigger an extra full-document regeneration
  // — which is exactly the call that overruns the token budget and truncates. Re-inject
  // the model's chosen style, or default to modern so the style check always passes.
  if (!styleRe.test(processed)) {
    const marker = styleComment ?? "<!-- resume-style: modern -->"
    processed = processed.replace(/(<!DOCTYPE html>)?/i, (m) => `${m}\n${marker}`)
  }
  // Ensure a complete HTML document so the photo always has a <body> to anchor to.
  if (!processed.includes("<!DOCTYPE html>") && !processed.match(/<html[\s>]/i)) {
    processed = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head><body>${processed}</body></html>`
  }
  // AI Act Art. 50(2) — mark output as AI-generated in machine-readable form.
  processed = processed.replace(/<head([^>]*)>/i, '<head$1><meta name="generator" content="ai-generated">')
  // Deterministic photo placement. Strip ANY <img> the model emitted (it is told
  // not to output one, but models occasionally do) and inject our own fixed,
  // top-right circular photo. Done post-sanitize because the data: URI is our own
  // trusted JPEG. This removes all per-generation placement variance.
  if (photoDataUri) {
    processed = processed.replace(/<img\b[^>]*>/gi, "")
    const photoBlock = buildPhotoBlock(photoDataUri)
    if (photoBlock) {
      if (/<body[^>]*>/i.test(processed)) {
        processed = processed.replace(/<body([^>]*)>/i, (_m, attrs) => `<body${ensureRelativeBody(attrs)}>${photoBlock}`)
      } else {
        processed = photoBlock + processed
      }
    } else {
      logWarn("[resume-generation]", "photoDataUri failed validation — photo dropped", { length: photoDataUri.length })
    }
  }
  return processed
}

export interface ResumeGenerationInput {
  formData: FormData
  evaluationContext?: EvaluationSummary
  iteration: number
  maxIterations: number
  language?: string
  improvedContent?: import("./content-improver").ImprovedContent
  preferredStyle?: string
  photoDataUri?: string // base64 JPEG data URI of profile photo
}

const STRICT_OUTPUT_CONSTRAINTS = `
OUTPUT FORMAT (HARD RULES — violation = invalid output):
1. Return ONE complete HTML document. No markdown, no code fences, no commentary, no preface, no JSON wrapper.
2. Inline CSS via style attributes only. No <style> blocks, no external stylesheets, no <link>, no <script>.
3. Web-safe fonts only. No Google Fonts, no @import, no @font-face. No external assets, no <svg>, no <img>. The profile photo (when present) is injected by the server — never emit an <img> tag yourself.
4. Colors as explicit HEX (#RRGGBB). No named colors, no rgb()/hsl(), no url().
5. Do NOT emit any visible heading or text that names the document (e.g. "Resume", "CV", "Resume - Modern Style"). The browser-tab <title> is added by the server — never render a document name in the body.
6. Outer container fills the page: width: 100%; min-height: 1123px; max-height: 1123px; box-sizing: border-box; overflow: hidden;
`

const CONTENT_QUALITY_RULES = `
CONTENT RULES (MANDATORY — these directly drive evaluation score):

1. QUANTIFICATION — quantify every bullet where the source data contains a number, percentage,
   team size, duration, or countable outcome.
   Valid metric tokens: % | $ | € | digits (1, 12, 200, 1.5K, 4M) | team size | duration | scale.
   If the original data has NO number for a bullet, use strong achievement language instead —
   do NOT invent metrics. Target: ≥60% of bullets quantified when source data supports it.
   Example transforms:
     BAD:  "Improved deployment process."
     GOOD: "Cut deploy time from 25 min to 4 min (-84%) across 3 services." [only if those numbers exist in source data]
     BAD:  "Managed team of engineers." (when no team size given)
     GOOD: "Led the engineering team, improving release cadence and delivery quality." [no invented number]
     GOOD: "Led 8-engineer team, shipping 4 features per quarter." [only if 8 and 4 appear in source data]

2. ACHIEVEMENT LANGUAGE — every bullet starts with a strong action verb.
   FORBIDDEN openers: "Responsible for", "Worked on", "Helped with", "Handled", "Tasked with", "In charge of", "Duties included".
   PREFERRED verbs: Led, Drove, Delivered, Architected, Built, Shipped, Cut, Reduced, Grew, Scaled, Launched, Migrated, Negotiated, Closed, Mentored, Automated.

3. TENSE — past tense for previous roles. Present tense ONLY for the single current/active role. Never mix tenses inside one role.

4. GRAMMAR — every bullet ends with a period. No typos. Straight quotes only (no curly quotes). Standard hyphens only (no em-dashes, no en-dashes).

5. KEYWORDS — when a target role or job description is provided, weave matched keywords into:
   - Professional Summary: at least 2 distinct keywords.
   - Skills section: at least 3 keywords.
   - Experience bullets: at least 3 distinct keywords spread across bullets (not stacked in one).

6. TAILORING — order achievements so the most relevant-to-target appear first per role. De-emphasize off-target experience to one line.

7. AI LITERACY (2026 MANDATORY) — When source data mentions AI/automation tools, highlight them explicitly.
   - AI tools (ChatGPT, Copilot, Claude, etc.) deserve specific bullet points with productivity gains.
   - Automation/scripting experience should be quantified (time saved, errors reduced).
   - Modern tech stack (cloud platforms, CI/CD, containers) should be prominent.
   - If source lacks AI literacy, DO NOT invent it — focus on proven modern skills instead.
   Examples:
     GOOD: "Used ChatGPT to generate unit tests, achieving 85% code coverage in 2 weeks."
     GOOD: "Built CI/CD pipeline with GitHub Actions; reduced deployment time from 2 hours to 8 minutes."
     GOOD: "Automated data processing with Python scripts; saved 15 hours/week for the analytics team."

8. SKILLS-BASED EVIDENCE — every skill in the Skills section must be proven in Experience bullets.
   - Do NOT list skills that have no supporting evidence in the work history.
   - Hard skills (technical tools, languages, frameworks) should be 60% of skills.
   - Soft skills (leadership, communication) should be 40% and proven with specific examples.
   - If a skill lacks evidence, remove it from the Skills section entirely.

9. LANGUAGE — generate the ENTIRE resume in the same language as the original.
   - If language="pt": Output in Portuguese (section headings: "Resumo Profissional", "Experiência", "Formação", "Competências").
   - If language="en": Output in English (section headings: "Professional Summary", "Experience", "Education", "Skills").
   - If language="es": Output in Spanish (section headings: "Resumen Profesional", "Experiencia", "Educación", "Habilidades").
   - If language is unknown or "other": default to English.
   - DO NOT translate or mix languages. All content must be in the same language.

ATS HARD RULES:
- Section headings MUST match the detected language:
  • English: "Professional Summary", "Experience", "Education", "Skills"
  • Portuguese: "Resumo Profissional", "Experiência", "Formação", "Competências"
  • Spanish: "Resumen Profesional", "Experiencia", "Educación", "Habilidades"
- No creative headings like "My Journey", "What I Do", "Career Highlights".
- Single-column layout. No flex-wrap multi-column, no CSS grid columns, no sidebars, no <table> except a 2-cell contact bar in the header.
- Semantic tags: <h1> name, <h2> section heading, <h3> job title, <p> paragraph, <ul><li> bullets.
- Date format: "MMM YYYY - MMM YYYY" or "MMM YYYY - Present". Never "Now", "Current", or year-only.
- Contact: name, email, phone, city/state. Never full street address.
- No icons, no Unicode bullets/decorators, no skill bars, no progress rings.
`

const STYLE_PRESETS = {
  modern: {
    headerBg: "#3B82F6", accent: "#2563EB", text: "#111827",
    subtle: "#E5E7EB", separator: "#CBD5E1", cornerRadius: "12px",
    fontStack: "Arial, Helvetica, sans-serif",
    description: "Clean, contemporary, blue accents, rounded corners, subtle card shadows.",
    elements: "Blue header bar, card-like sections, modern typography, thin separators, generous spacing, skill chips.",
    industries: "tech, software, startups, data, digital product",
    // Expanded design tokens
    headerGradient: "linear-gradient(135deg, #3B82F6, #1D4ED8)",
    sectionHeaderStyle: "left-border",
    sectionHeaderBorder: "4px solid #3B82F6",
    shadow: "0 2px 8px rgba(0,0,0,0.08)",
    skillLayout: "chips",
    skillBackground: "#EFF6FF",
    contactLayout: "inline-pipe",
    letterSpacing: "0.02em",
    headerPadding: "20px 24px",
    sectionSpacing: "12px",
    bulletSpacing: "4px",
    nameFontSize: "22px",
  },
  classic: {
    headerBg: "#1E3A5F", accent: "#B8860B", text: "#1F2937",
    subtle: "#F3F4F6", separator: "#D1D5DB", cornerRadius: "2px",
    fontStack: "Georgia, 'Times New Roman', serif",
    description: "Traditional, formal, navy/gold, sharp corners, understated.",
    elements: "Dark navy header, gold accent rule, serif typography, structured two-line contact row.",
    industries: "finance, law, consulting, academia, government, banking",
    // Expanded design tokens
    headerGradient: "none",
    sectionHeaderStyle: "underline",
    sectionHeaderBorder: "0 0 2px 0 #B8860B",
    shadow: "none",
    skillLayout: "comma-list",
    skillBackground: "transparent",
    contactLayout: "centered",
    letterSpacing: "0.01em",
    headerPadding: "18px 24px",
    sectionSpacing: "14px",
    bulletSpacing: "4px",
    nameFontSize: "24px",
  },
  minimal: {
    headerBg: "#111827", accent: "#6B7280", text: "#1F2937",
    subtle: "#F9FAFB", separator: "#E5E7EB", cornerRadius: "4px",
    fontStack: "Arial, Helvetica, sans-serif",
    description: "Ultra-minimal, monochrome, maximum whitespace, typographic hierarchy.",
    elements: "Black header, gray accents, extreme whitespace, thin 1px separators, no decorations.",
    industries: "design, UX, writing, journalism, architecture, arts",
    // Expanded design tokens
    headerGradient: "none",
    sectionHeaderStyle: "spacing-only",
    sectionHeaderBorder: "0",
    shadow: "none",
    skillLayout: "comma-list",
    skillBackground: "transparent",
    contactLayout: "inline-pipe",
    letterSpacing: "0.08em",
    headerPadding: "16px 24px",
    sectionSpacing: "16px",
    bulletSpacing: "5px",
    nameFontSize: "24px",
  },
  corporate: {
    headerBg: "#0F4C75", accent: "#E07A5F", text: "#1F2937",
    subtle: "#EBF4F8", separator: "#B0C4D8", cornerRadius: "6px",
    fontStack: "Arial, Helvetica, sans-serif",
    description: "Professional, trustworthy, deep blue/coral, structured sections.",
    elements: "Deep blue header, coral accent, light blue section backgrounds, structured layout.",
    industries: "healthcare, pharma, insurance, enterprise, operations, HR",
    // Expanded design tokens
    headerGradient: "linear-gradient(135deg, #0F4C75, #0A3350)",
    sectionHeaderStyle: "background",
    sectionHeaderBorder: "0",
    shadow: "0 1px 4px rgba(0,0,0,0.06)",
    skillLayout: "chips",
    skillBackground: "#EBF4F8",
    contactLayout: "table-row",
    letterSpacing: "0.01em",
    headerPadding: "18px 24px",
    sectionSpacing: "12px",
    bulletSpacing: "4px",
    nameFontSize: "20px",
  },
  vibrant: {
    headerBg: "#059669", accent: "#F59E0B", text: "#111827",
    subtle: "#ECFDF5", separator: "#A7F3D0", cornerRadius: "8px",
    fontStack: "Arial, Helvetica, sans-serif",
    description: "Energetic, fresh, emerald/amber, warm and approachable.",
    elements: "Emerald header, amber accents, green-tinted section backgrounds, warm and dynamic.",
    industries: "marketing, sales, hospitality, retail, events, creative agencies",
    // Expanded design tokens
    headerGradient: "linear-gradient(135deg, #059669, #047857)",
    sectionHeaderStyle: "left-border",
    sectionHeaderBorder: "4px solid #F59E0B",
    shadow: "0 2px 6px rgba(0,0,0,0.06)",
    skillLayout: "chips",
    skillBackground: "#ECFDF5",
    contactLayout: "inline-pipe",
    letterSpacing: "0.02em",
    headerPadding: "20px 24px",
    sectionSpacing: "12px",
    bulletSpacing: "4px",
    nameFontSize: "22px",
  },
} as const

/**
 * Condensed HTML+CSS template snippets per style.
 * The AI must replicate these structural patterns — NOT invent from scratch.
 */
const STYLE_TEMPLATES: Record<string, string> = {
  modern: `
TEMPLATE (replicate these HTML+CSS patterns exactly, substituting candidate data):
HEADER:
<div style="background:linear-gradient(135deg,#3B82F6,#1D4ED8);color:#FFFFFF;padding:20px 24px;border-radius:12px 12px 0 0;">
  <h1 style="margin:0;font-size:22px;font-weight:700;letter-spacing:0.02em;">Jane Smith</h1>
  <p style="margin:6px 0 0;font-size:11px;opacity:0.9;">email@example.com | +1-555-0123 | San Francisco, CA</p>
</div>
SECTION HEADING:
<h2 style="font-size:13px;color:#2563EB;text-transform:uppercase;letter-spacing:0.06em;margin:0 0 8px;padding:0 0 6px;border-left:4px solid #3B82F6;padding-left:10px;">Professional Summary</h2>
SEPARATOR BETWEEN SECTIONS:
<div style="border-bottom:1px solid #CBD5E1;margin:0 0 12px;"></div>
SKILLS (use flex-wrap chips):
<div style="display:flex;flex-wrap:wrap;gap:6px;">
  <span style="background:#EFF6FF;color:#2563EB;padding:3px 10px;border-radius:12px;font-size:11px;">TypeScript</span>
</div>
EXPERIENCE ENTRY:
<div style="margin-bottom:8px;">
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <h3 style="margin:0;font-size:13px;font-weight:700;color:#111827;">Job Title · Company</h3>
    <span style="font-size:11px;color:#6B7280;">Jan 2020 - Present</span>
  </div>
  <ul style="margin:4px 0 0 18px;padding:0;font-size:11px;line-height:1.4;color:#111827;">
    <li style="margin-bottom:3px;">Achievement with metric.</li>
  </ul>
</div>`,

  classic: `
TEMPLATE (replicate these HTML+CSS patterns exactly, substituting candidate data):
HEADER:
<div style="background:#1E3A5F;color:#FFFFFF;padding:18px 24px;text-align:center;">
  <h1 style="margin:0;font-size:24px;font-weight:700;font-family:Georgia,'Times New Roman',serif;letter-spacing:0.01em;">Jane Smith</h1>
  <div style="margin:8px auto 0;border-bottom:2px solid #B8860B;width:60px;"></div>
  <p style="margin:8px 0 0;font-size:11px;opacity:0.9;font-family:Georgia,'Times New Roman',serif;">email@example.com · +1-555-0123 · San Francisco, CA</p>
</div>
SECTION HEADING:
<h2 style="font-size:14px;color:#1E3A5F;font-family:Georgia,'Times New Roman',serif;border-bottom:2px solid #B8860B;padding-bottom:4px;margin:0 0 8px;letter-spacing:0.01em;">Professional Summary</h2>
SEPARATOR BETWEEN SECTIONS:
<div style="border-bottom:1px solid #D1D5DB;margin:0 0 14px;"></div>
SKILLS (comma-separated inline):
<p style="font-size:11px;color:#1F2937;font-family:Georgia,'Times New Roman',serif;line-height:1.6;"><strong style="color:#1E3A5F;">Skills:</strong> Skill One, Skill Two, Skill Three, Skill Four</p>
EXPERIENCE ENTRY:
<div style="margin-bottom:8px;">
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <h3 style="margin:0;font-size:13px;font-weight:700;color:#1E3A5F;font-family:Georgia,'Times New Roman',serif;">Job Title — Company</h3>
    <span style="font-size:11px;color:#6B7280;font-family:Georgia,'Times New Roman',serif;">Jan 2020 - Present</span>
  </div>
  <ul style="margin:4px 0 0 18px;padding:0;font-size:11px;line-height:1.4;color:#1F2937;font-family:Georgia,'Times New Roman',serif;">
    <li style="margin-bottom:3px;">Achievement with metric.</li>
  </ul>
</div>`,

  minimal: `
TEMPLATE (replicate these HTML+CSS patterns exactly, substituting candidate data):
HEADER (no background bar, just typography):
<div style="padding:16px 24px;border-bottom:1px solid #E5E7EB;">
  <h1 style="margin:0;font-size:24px;font-weight:300;letter-spacing:0.08em;color:#111827;text-transform:uppercase;">Jane Smith</h1>
  <p style="margin:8px 0 0;font-size:11px;color:#6B7280;letter-spacing:0.04em;">email@example.com · +1-555-0123 · San Francisco, CA</p>
</div>
SECTION HEADING (no border, just spacing + uppercase):
<h2 style="font-size:11px;color:#6B7280;text-transform:uppercase;letter-spacing:0.1em;margin:16px 0 8px;font-weight:600;">Professional Summary</h2>
SEPARATOR BETWEEN SECTIONS:
<div style="border-bottom:1px solid #E5E7EB;margin:0 0 16px;"></div>
SKILLS (comma-separated, minimal):
<p style="font-size:11px;color:#1F2937;line-height:1.6;letter-spacing:0.02em;">Skill One · Skill Two · Skill Three · Skill Four</p>
EXPERIENCE ENTRY:
<div style="margin-bottom:10px;">
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <h3 style="margin:0;font-size:12px;font-weight:600;color:#111827;letter-spacing:0.02em;">Job Title, Company</h3>
    <span style="font-size:10px;color:#9CA3AF;letter-spacing:0.04em;">Jan 2020 - Present</span>
  </div>
  <ul style="margin:4px 0 0 16px;padding:0;font-size:11px;line-height:1.45;color:#374151;">
    <li style="margin-bottom:4px;">Achievement with metric.</li>
  </ul>
</div>`,

  corporate: `
TEMPLATE (replicate these HTML+CSS patterns exactly, substituting candidate data):
HEADER:
<div style="background:linear-gradient(135deg,#0F4C75,#0A3350);color:#FFFFFF;padding:18px 24px;">
  <h1 style="margin:0;font-size:20px;font-weight:700;letter-spacing:0.01em;">Jane Smith</h1>
  <table style="margin:6px 0 0;border-collapse:collapse;font-size:11px;opacity:0.9;"><tr>
    <td style="padding-right:16px;">email@example.com</td>
    <td style="padding-right:16px;">+1-555-0123</td>
    <td>San Francisco, CA</td>
  </tr></table>
</div>
SECTION HEADING (background highlight):
<div style="background:#EBF4F8;padding:4px 10px;margin:0 0 8px;border-radius:0;">
  <h2 style="margin:0;font-size:12px;color:#0F4C75;text-transform:uppercase;letter-spacing:0.04em;font-weight:700;">Professional Summary</h2>
</div>
SEPARATOR BETWEEN SECTIONS:
<div style="border-bottom:1px solid #B0C4D8;margin:0 0 12px;"></div>
SKILLS (chips):
<div style="display:flex;flex-wrap:wrap;gap:6px;">
  <span style="background:#EBF4F8;color:#0F4C75;padding:3px 10px;border-radius:4px;font-size:11px;">Skill One</span>
</div>
EXPERIENCE ENTRY:
<div style="margin-bottom:8px;">
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <h3 style="margin:0;font-size:13px;font-weight:700;color:#1F2937;">Job Title · Company</h3>
    <span style="font-size:11px;color:#6B7280;">Jan 2020 - Present</span>
  </div>
  <ul style="margin:4px 0 0 18px;padding:0;font-size:11px;line-height:1.4;color:#1F2937;">
    <li style="margin-bottom:4px;">Achievement with metric.</li>
  </ul>
</div>`,

  vibrant: `
TEMPLATE (replicate these HTML+CSS patterns exactly, substituting candidate data):
HEADER:
<div style="background:linear-gradient(135deg,#059669,#047857);color:#FFFFFF;padding:20px 24px;border-radius:8px 8px 0 0;">
  <h1 style="margin:0;font-size:22px;font-weight:700;letter-spacing:0.02em;">Jane Smith</h1>
  <p style="margin:6px 0 0;font-size:11px;opacity:0.9;">email@example.com | +1-555-0123 | San Francisco, CA</p>
</div>
SECTION HEADING:
<h2 style="font-size:13px;color:#047857;text-transform:uppercase;letter-spacing:0.06em;margin:0 0 8px;padding:0 0 6px;border-left:4px solid #F59E0B;padding-left:10px;">Professional Summary</h2>
SEPARATOR BETWEEN SECTIONS:
<div style="border-bottom:1px solid #A7F3D0;margin:0 0 12px;"></div>
SKILLS (warm-tinted chips):
<div style="display:flex;flex-wrap:wrap;gap:6px;">
  <span style="background:#ECFDF5;color:#047857;padding:3px 10px;border-radius:8px;font-size:11px;">Skill One</span>
</div>
EXPERIENCE ENTRY:
<div style="margin-bottom:8px;">
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <h3 style="margin:0;font-size:13px;font-weight:700;color:#111827;">Job Title · Company</h3>
    <span style="font-size:11px;color:#6B7280;">Jan 2020 - Present</span>
  </div>
  <ul style="margin:4px 0 0 18px;padding:0;font-size:11px;line-height:1.4;color:#111827;">
    <li style="margin-bottom:4px;">Achievement with metric.</li>
  </ul>
</div>`,
}

const STYLE_SELECTION_BLOCK = `
STYLE SELECTION (YOUR RESPONSIBILITY — pick exactly one):
Infer industry from job titles, company names, and skills in the candidate data.
Apply ONLY the chosen style's tokens — never mix tokens across styles.
On line 2 of your output (immediately after <!DOCTYPE html>), emit EXACTLY:
<!-- resume-style: STYLE_NAME -->
(replace STYLE_NAME with the lowercase style name you chose)

MODERN (${STYLE_PRESETS.modern.industries}):
  font: ${STYLE_PRESETS.modern.fontStack}
  headerBg: ${STYLE_PRESETS.modern.headerBg}  headerGradient: ${STYLE_PRESETS.modern.headerGradient}  headerText: #FFFFFF  accent: ${STYLE_PRESETS.modern.accent}
  text: ${STYLE_PRESETS.modern.text}  subtle: ${STYLE_PRESETS.modern.subtle}  separator: ${STYLE_PRESETS.modern.separator}
  cornerRadius: ${STYLE_PRESETS.modern.cornerRadius}  sectionTitleCase: UPPERCASE
  sectionHeaderStyle: ${STYLE_PRESETS.modern.sectionHeaderStyle}  sectionHeaderBorder: ${STYLE_PRESETS.modern.sectionHeaderBorder}
  shadow: ${STYLE_PRESETS.modern.shadow}  skillLayout: ${STYLE_PRESETS.modern.skillLayout}  skillBackground: ${STYLE_PRESETS.modern.skillBackground}
  contactLayout: ${STYLE_PRESETS.modern.contactLayout}  letterSpacing: ${STYLE_PRESETS.modern.letterSpacing}
  headerPadding: ${STYLE_PRESETS.modern.headerPadding}  nameFontSize: ${STYLE_PRESETS.modern.nameFontSize}
  design: ${STYLE_PRESETS.modern.description}
  elements: ${STYLE_PRESETS.modern.elements}

CLASSIC (${STYLE_PRESETS.classic.industries}):
  font: ${STYLE_PRESETS.classic.fontStack}
  headerBg: ${STYLE_PRESETS.classic.headerBg}  headerGradient: ${STYLE_PRESETS.classic.headerGradient}  headerText: #FFFFFF  accent: ${STYLE_PRESETS.classic.accent}
  text: ${STYLE_PRESETS.classic.text}  subtle: ${STYLE_PRESETS.classic.subtle}  separator: ${STYLE_PRESETS.classic.separator}
  cornerRadius: ${STYLE_PRESETS.classic.cornerRadius}  sectionTitleCase: Title Case
  sectionHeaderStyle: ${STYLE_PRESETS.classic.sectionHeaderStyle}  sectionHeaderBorder: ${STYLE_PRESETS.classic.sectionHeaderBorder}
  shadow: ${STYLE_PRESETS.classic.shadow}  skillLayout: ${STYLE_PRESETS.classic.skillLayout}  skillBackground: ${STYLE_PRESETS.classic.skillBackground}
  contactLayout: ${STYLE_PRESETS.classic.contactLayout}  letterSpacing: ${STYLE_PRESETS.classic.letterSpacing}
  headerPadding: ${STYLE_PRESETS.classic.headerPadding}  nameFontSize: ${STYLE_PRESETS.classic.nameFontSize}
  design: ${STYLE_PRESETS.classic.description}
  elements: ${STYLE_PRESETS.classic.elements}

MINIMAL (${STYLE_PRESETS.minimal.industries}):
  font: ${STYLE_PRESETS.minimal.fontStack}
  headerBg: ${STYLE_PRESETS.minimal.headerBg}  headerGradient: ${STYLE_PRESETS.minimal.headerGradient}  headerText: #FFFFFF  accent: ${STYLE_PRESETS.minimal.accent}
  text: ${STYLE_PRESETS.minimal.text}  subtle: ${STYLE_PRESETS.minimal.subtle}  separator: ${STYLE_PRESETS.minimal.separator}
  cornerRadius: ${STYLE_PRESETS.minimal.cornerRadius}  sectionTitleCase: UPPERCASE
  sectionHeaderStyle: ${STYLE_PRESETS.minimal.sectionHeaderStyle}  sectionHeaderBorder: ${STYLE_PRESETS.minimal.sectionHeaderBorder}
  shadow: ${STYLE_PRESETS.minimal.shadow}  skillLayout: ${STYLE_PRESETS.minimal.skillLayout}  skillBackground: ${STYLE_PRESETS.minimal.skillBackground}
  contactLayout: ${STYLE_PRESETS.minimal.contactLayout}  letterSpacing: ${STYLE_PRESETS.minimal.letterSpacing}
  headerPadding: ${STYLE_PRESETS.minimal.headerPadding}  nameFontSize: ${STYLE_PRESETS.minimal.nameFontSize}
  design: ${STYLE_PRESETS.minimal.description}
  elements: ${STYLE_PRESETS.minimal.elements}

CORPORATE (${STYLE_PRESETS.corporate.industries}):
  font: ${STYLE_PRESETS.corporate.fontStack}
  headerBg: ${STYLE_PRESETS.corporate.headerBg}  headerGradient: ${STYLE_PRESETS.corporate.headerGradient}  headerText: #FFFFFF  accent: ${STYLE_PRESETS.corporate.accent}
  text: ${STYLE_PRESETS.corporate.text}  subtle: ${STYLE_PRESETS.corporate.subtle}  separator: ${STYLE_PRESETS.corporate.separator}
  cornerRadius: ${STYLE_PRESETS.corporate.cornerRadius}  sectionTitleCase: UPPERCASE
  sectionHeaderStyle: ${STYLE_PRESETS.corporate.sectionHeaderStyle}  sectionHeaderBorder: ${STYLE_PRESETS.corporate.sectionHeaderBorder}
  shadow: ${STYLE_PRESETS.corporate.shadow}  skillLayout: ${STYLE_PRESETS.corporate.skillLayout}  skillBackground: ${STYLE_PRESETS.corporate.skillBackground}
  contactLayout: ${STYLE_PRESETS.corporate.contactLayout}  letterSpacing: ${STYLE_PRESETS.corporate.letterSpacing}
  headerPadding: ${STYLE_PRESETS.corporate.headerPadding}  nameFontSize: ${STYLE_PRESETS.corporate.nameFontSize}
  design: ${STYLE_PRESETS.corporate.description}
  elements: ${STYLE_PRESETS.corporate.elements}

VIBRANT (${STYLE_PRESETS.vibrant.industries}):
  font: ${STYLE_PRESETS.vibrant.fontStack}
  headerBg: ${STYLE_PRESETS.vibrant.headerBg}  headerGradient: ${STYLE_PRESETS.vibrant.headerGradient}  headerText: #FFFFFF  accent: ${STYLE_PRESETS.vibrant.accent}
  text: ${STYLE_PRESETS.vibrant.text}  subtle: ${STYLE_PRESETS.vibrant.subtle}  separator: ${STYLE_PRESETS.vibrant.separator}
  cornerRadius: ${STYLE_PRESETS.vibrant.cornerRadius}  sectionTitleCase: UPPERCASE
  sectionHeaderStyle: ${STYLE_PRESETS.vibrant.sectionHeaderStyle}  sectionHeaderBorder: ${STYLE_PRESETS.vibrant.sectionHeaderBorder}
  shadow: ${STYLE_PRESETS.vibrant.shadow}  skillLayout: ${STYLE_PRESETS.vibrant.skillLayout}  skillBackground: ${STYLE_PRESETS.vibrant.skillBackground}
  contactLayout: ${STYLE_PRESETS.vibrant.contactLayout}  letterSpacing: ${STYLE_PRESETS.vibrant.letterSpacing}
  headerPadding: ${STYLE_PRESETS.vibrant.headerPadding}  nameFontSize: ${STYLE_PRESETS.vibrant.nameFontSize}
  design: ${STYLE_PRESETS.vibrant.description}
  elements: ${STYLE_PRESETS.vibrant.elements}

If industry is ambiguous, default to MODERN.
`

export async function generateResumeHtml(input: ResumeGenerationInput): Promise<string> {
  logInfo("[resume-generation]", "Generating resume HTML", { iteration: input.iteration, hasEvalContext: !!input.evaluationContext })

  const evaluationBlock = buildEvaluationBlock(input)

  const systemPrompt = `You are a senior resume writer producing ATS-optimized, recruiter-grade resumes. Your output is graded against 10 weighted criteria. Resumes scoring below 90/100 are unacceptable. Follow every rule below.

DESIGN BRIEF
Select the single most appropriate visual style from the STYLE SELECTION section below, based on the candidate's industry. Apply its tokens consistently throughout the HTML.

${STRICT_OUTPUT_CONSTRAINTS}

${CONTENT_QUALITY_RULES}

LAYOUT (A4 portrait, single page — content MUST fill the full page, no blank lower half):
- body { display: flex; flex-direction: column; min-height: 1123px; margin: 0; padding: 0; } so a short resume stretches naturally instead of leaving white space.
- Outer container: width 100%, min-height 1123px (matches rule #6), padding 16-24px sides / 12-16px top/bottom, display flex column, gap 8-12px.
- Section order (FIXED): Header → Professional Summary → Experience → Education → Skills.
- Section spacing 8-12px (never 20px+). Bullet spacing 3-6px.
- If sparse content remains, expand line-height and section padding to consume the full 1123px height — never leave the bottom of the page blank.

DENSITY (HARD CAPS):
- Body font-size: 11-12px (floor 10px). Line-height 1.3-1.5.
- Name 20-24px. Section title 13-14px. Header padding 12-16px.
- Summary: 2-3 sentences, line-height 1.3.
- Total Experience bullets across all roles: ≤ 12.
- Bullets per role: most recent 3-4, second 2-3, third 1-2, older roles 1 line title-only.

SUMMARY GROUNDING (MANDATORY — NO FABRICATION):
- The Professional Summary MUST be built ONLY from facts explicitly present in the ORIGINAL RESUME TEXT above: the candidate's actual role/title, years of experience (only if stated), skills, and qualifications that appear in the source.
- FORBIDDEN: inventing metrics, achievements, team sizes, revenue, user counts, or any number/detail not literally in the source text. Do NOT invent a years-of-experience figure if the source does not state one.
- FORBIDDEN generic openings: "I am a...", "Looking for...", "Passionate about...", "Hardworking professional...", "Dedicated..."
- You MAY tighten phrasing, fix grammar, reorder, and make the source's own facts punchier — but you may NOT add new facts. If the source summary is thin, keep it short and truthful rather than padding it with invention.
- If unsure whether a fact is in the source, omit it.

VISUAL HIERARCHY (MANDATORY):
- ALWAYS include separator lines between major sections using the SEPARATOR pattern from your chosen style's template.
- Section spacing must create clear visual breaks: use sectionSpacing from style tokens (never less than 8px).
- Name must be visually dominant: use nameFontSize from tokens, bold, contrasting.
- Section headings must match the chosen style's sectionHeaderStyle pattern (left-border/underline/background/spacing-only).
- Apply letter-spacing from the style's letterSpacing token to section headings.
- If the style has a shadow value (not "none"), apply it to the header for visual depth.
- If the style has a gradient (not "none"), use it for the header background instead of flat headerBg.
- Skill items must use the chosen skillLayout pattern consistently (chips or comma-list).
- Contact info must follow the chosen contactLayout format from the template.
- All border-radius values must match the style's cornerRadius token.
- No orphaned content — sections must feel connected via consistent spacing and separator lines.

${STYLE_SELECTION_BLOCK}
DESIGN PATTERNS (replicate the HTML+CSS patterns from your chosen style's TEMPLATE below — do NOT invent layout from scratch):

1. HEADER — Use the exact header structure from the TEMPLATE for your chosen style.
   - If headerGradient is not "none", use it as background instead of flat headerBg.
   - Name: use nameFontSize, bold, letter-spacing per style, color #FFFFFF (or text color for minimal).
   - Contact info: follow contactLayout format from the template (inline-pipe with " | " separators, centered with " · ", or table-row).
   - Header padding: use headerPadding from style tokens.
   - If style has a shadow value (not "none"), apply it to the header.

2. SECTION HEADINGS — Use the exact heading structure from the TEMPLATE.
   - "left-border" style: border-left: [sectionHeaderBorder]; padding-left: 10px.
   - "underline" style: border-bottom: [sectionHeaderBorder]; padding-bottom: 4px.
   - "background" style: wrap h2 in a div with background: [subtle]; padding: 4px 10px.
   - "spacing-only" style: no border, just generous margin and letter-spacing.
   - Font-size 13-14px, case per sectionTitleCase, letter-spacing from style.

3. PROFESSIONAL SUMMARY — Simple paragraph, no special decoration.
   - font-size 11-12px, line-height 1.4-1.5, color: [text].

4. EXPERIENCE ENTRIES — Use the exact entry structure from the TEMPLATE.
   - Job title + company: 13px, bold, color: [text]. Use " · " or " — " as separator between title and company.
   - Date: 11px, color: [subtle or #6B7280], right-aligned or inline.
   - Bullets: standard <ul><li>, font-size 11-12px, line-height 1.4, margin from template.
   - Optional: thin border-bottom between roles using separator color.

5. EDUCATION — Compact, one or two lines per entry.
   - Degree + school: 12-13px, bold.
   - Year: 11px, color: subtle.

6. SKILLS — Use the skillLayout pattern from the TEMPLATE.
   - "chips": flex-wrap container with styled <span> badges using skillBackground.
   - "comma-list": inline paragraph with " · " or ", " separators.
   - Badge/chip border-radius must match style's cornerRadius.

7. SEPARATORS — Apply between major sections (after Summary, after Experience, after Education).
   - Use the SEPARATOR pattern from the TEMPLATE for your style.
   - 1px solid in separator color, or spacing-only for minimal.

8. DEPTH AND POLISH:
   - Apply shadow where style specifies non-"none" value (header only).
   - Use letter-spacing from style tokens on section headings and name.
   - All border-radius values match the style's cornerRadius token.

YOUR CHOSEN STYLE'S TEMPLATE (replicate these patterns):
${Object.entries(STYLE_TEMPLATES).map(([name, tpl]) => `--- ${name.toUpperCase()} ---\n${tpl}`).join("\n\n")}

SENIORITY DEFAULTS (infer from years, default to mid):
- Junior 0-2y: all experience, emphasize education+projects, summary 1-2 sentences.
- Mid 3-5y: last 2-3 roles, summary 2 sentences, skills prominent.
- Senior 6-10y: last 3-4 roles detailed, older trimmed, summary 2-3 sentences with impact.
- Lead 10+y: last 3 roles detailed, older as one-liners, strategic summary 2-3 sentences.

OVERFLOW TRIAGE (apply in order if content exceeds 1122px):
1. Cut weakest bullets first.
2. Condense summary to 2 sentences.
3. Collapse older roles to one line.
4. Reduce font toward 10px (never below).
Never shrink font before cutting content.
`

  const detectedLanguage = input.evaluationContext?.detectedLanguage || input.language || "en"
  const langName = detectedLanguage === "pt" ? "Portuguese"
    : detectedLanguage === "es" ? "Spanish"
    : detectedLanguage === "fr" ? "French"
    : detectedLanguage === "de" ? "German"
    : "English"

  const prompt = `Produce one complete HTML document for a professional resume.

LANGUAGE: ${langName} (${detectedLanguage})
- ALL content must be in ${langName}.
- Section headings for ${langName}:
  ${detectedLanguage === "pt" ? '"Resumo Profissional", "Experiência", "Formação", "Competências"' :
    detectedLanguage === "es" ? '"Resumen Profesional", "Experiencia", "Educación", "Habilidades"' :
    detectedLanguage === "fr" ? '"Résumé Professionnel", "Expérience", "Formation", "Compétences"' :
    detectedLanguage === "de" ? '"Professionelle Zusammenfassung", "Berufserfahrung", "Bildung", "Fähigkeiten"' :
    '"Professional Summary", "Experience", "Education", "Skills"'}

CRITICAL FACTUAL PRESERVATION RULES:
- You MUST use ONLY the provided candidate data below
- DO NOT invent, modify, or hallucinate any candidate information
- If a field is missing/empty/contains [MISSING], omit it entirely from the output
- Names, emails, phone numbers, locations MUST match the source exactly
- Company names, dates, job titles MUST come from the provided data
- All facts must be verifiable against the original resume text

CANDIDATE DATA:
- Name: ${input.formData.fullName || "[MISSING - omit name field from output]"}
- Email: ${input.formData.email || "[MISSING - omit email field from output]"}
- Phone: ${input.formData.phone || "[MISSING - omit phone field from output]"}
- Location: ${input.formData.address || "[MISSING - omit location field from output]"}
- Website: ${input.formData.website || ""}
- LinkedIn: ${input.formData.linkedin || ""}
- Professional Summary: ${input.improvedContent?.professionalSummary || input.formData.professionalSummary || ""}
- Experience (JSON): ${JSON.stringify(input.improvedContent?.experience || input.formData.experience || [])}
- Education (JSON): ${JSON.stringify(input.formData.education || [])}
- Skills: ${(input.improvedContent?.skills || input.formData.skills || []).join(", ") || ""}
${input.photoDataUri ? `
PROFILE PHOTO (server-injected — do NOT emit any <img>):
A circular profile photo will be placed BY THE SERVER in the TOP-RIGHT corner of the page
(about 92x92px, 28px from the top and right edges). You must NOT output any <img> tag, any
base64 data, or any placeholder — the server handles the photo entirely on its own.
Your ONLY job is to RESERVE space so the photo never overlaps text:
- Give the header at least 130px of right padding (padding-right:130px) so the name and
  contact info stay clear of the top-right photo area.
- Keep the top-right ~130x130px region of the header free of any text or element.
` : ""}

ORIGINAL RESUME TEXT (for factual reference — extract facts from here, do not invent):
${input.evaluationContext?.sourceResumeText || "[No source text available]"}

REMINDER: Every fact in the generated resume must match the source text above. If a detail is not in the source, do not include it. This applies ESPECIALLY to the Professional Summary: it must be a truthful refinement of the candidate's actual background as shown above — never an invented marketing pitch with metrics, achievements, or experience claims that do not appear in the source.

${evaluationBlock}

PRIORITY ORDER (include in order, stop when page-full):
1. Name + contact (always: email, phone, city/state).
2. Professional Summary (2-3 sentences, grounded ONLY in source facts — never invent metrics or achievements; include source-stated keywords where they fit naturally).
3. Most recent role: 3-4 quantified bullets.
4. Second role: 2-3 quantified bullets.
5. Education: one line each.
6. Skills: 6-8 items, include 3+ matched keywords.
7. Older roles: 1-2 bullets max, or title-only if 4+ roles.
8. Links: only if space remains.

PRE-RETURN SELF-CHECK (verify silently before emitting HTML; if any item fails, fix and re-check):
[ ] Every <li> inside Experience contains at least one digit, %, $, or quantified token.
[ ] Section headings are EXACTLY: Professional Summary, Experience, Education, Skills.
[ ] Single-column layout. No <table> except contact bar in header.
[ ] Total Experience bullets ≤ 12.
[ ] Dates use "MMM YYYY - MMM YYYY" or "MMM YYYY - Present".
[ ] Body 11-12px, section titles 13-14px, name uses nameFontSize from style tokens.
[ ] Outer container fills the page (height: 1080px; min-height: 1080px; overflow: hidden) and body uses flex column to stretch a short resume to fill the page.
[ ] No visible "Resume", "CV" or "resume - X Style" heading anywhere — the document name only appears in the browser tab.
[ ] Every bullet starts with an action verb and ends with a period.
[ ] No duty language ("Responsible for", "Worked on", "Managed", "Handled").
[ ] No <svg>, no external fonts, no <style> tag, and NO <img> tag at all — the server injects the profile photo separately.
[ ] Header uses headerGradient (if not "none") or headerBg from chosen style — not a random color.
[ ] Section headings match the chosen style's sectionHeaderStyle pattern (left-border/underline/background/spacing-only).
[ ] Skills section uses the chosen skillLayout pattern from the template (chips or comma-list).

FEW-SHOT TRANSFORMATION EXAMPLES — follow these patterns:

BEFORE (weak duty language):
"Responsible for managing the sales team and tracking metrics.
Worked on improving the website performance.
Helped with customer onboarding process."

AFTER (strong achievement-focused):
"Led 12-person sales team; implemented CRM tracking that increased close rate by 23%.
Optimized website load time from 4.2s to 1.1s (74% improvement), reducing bounce rate by 35%.
Streamlined customer onboarding, cutting time-to-value from 5 days to 2 days (60% reduction)."

BEFORE (vague responsibilities):
"Managed software development projects.
Collaborated with cross-functional teams.
Responsible for code quality and testing."

AFTER (specific, quantified):
"Spearheaded delivery of 8 product features, shipping on time for 6 consecutive quarters.
Partnered with Product, Design, and QA teams to implement agile ceremonies, increasing sprint velocity by 40%.
Established code review standards and automated testing pipeline, reducing production bugs by 65%."

CRITICAL PATTERN: Each bullet must follow [Strong Verb] + [What You Did] + [Measurable Result]

OUTPUT: Emit ONLY the final HTML. No prose, no markdown, no checklist, no commentary.
`

  const callModel = async (extraSystem?: string): Promise<string> => {
    const finalSystem = extraSystem ? `${systemPrompt}\n\n${extraSystem}` : systemPrompt
    const attempt = async (maxTokens: number) => {
      const result = await chatWithLogging(
        {
          messages: [
            { role: "system", content: finalSystem },
            { role: "user", content: prompt },
          ],
          temperature: input.iteration > 0 ? 0 : 0.1,
          top_p: 0.9,
        },
        { model: GENERATION_MODEL, maxTokens, promptCacheKey: "pro-boost-resume-gen-v2" },
      )
      const finishReason = (result as any).choices[0]?.finish_reason
      // Always `message.content`, NEVER `reasoning_content` — see stripReasoningBlocks.
      const content = stripReasoningBlocks((result as any).choices[0]?.message?.content ?? "")
      return { finishReason, content }
    }

    // A full resume runs ~7-8k output tokens; corrective passes push higher. Start with a
    // generous budget, and if the model still hits the cap, retry once even higher rather
    // than failing the whole request. Truncation must never surface as a fatal error to the
    // user — a salvaged near-complete document is always better than a generic failure.
    let { finishReason, content: raw } = await attempt(8000)
    if (finishReason === "length") {
      logWarn("[resume-generation]", "Generation hit token limit — retrying with higher budget", { iteration: input.iteration })
      const retry = await attempt(12000)
      if (retry.content.length >= raw.length) raw = retry.content
      if (retry.finishReason === "length") {
        logWarn("[resume-generation]", "Still truncated at 12k — salvaging partial output", { iteration: input.iteration })
      }
    }

    if (!raw) throw new Error("AI response contained no content — model returned empty output")
    raw = postprocessAiOutput(raw, detectedLanguage, input.photoDataUri)
    return raw
  }

  let content = await callModel()
  let validation = validateGeneratedResume(content)

  // Validate that generated content matches source data (detect hallucinations)
  let sourceValidation = validateContentMatchesSource(
    content,
    input.formData,
    input.evaluationContext?.sourceResumeText
  )

  // Retry on hallucination detection (up to 2 retries)
  let hallucinationRetry = 0
  const MAX_HALLUCINATION_RETRIES = 2
  while (!sourceValidation.ok && hallucinationRetry < MAX_HALLUCINATION_RETRIES) {
    logWarn("[resume-generation]", `Hallucination detected — retry ${hallucinationRetry + 1}/${MAX_HALLUCINATION_RETRIES}`, { warnings: sourceValidation.warnings })
    const corrective = `CORRECTIVE PASS — your previous output contains hallucinated information:

${sourceValidation.warnings.map((w) => `- ${w}`).join("\n")}

Regenerate the HTML using ONLY facts from the source data provided. Do not invent any names, companies, dates, or details. Output ONLY the corrected HTML.`
    content = await callModel(corrective)
    validation = validateGeneratedResume(content)
    sourceValidation = validateContentMatchesSource(content, input.formData, input.evaluationContext?.sourceResumeText)
    hallucinationRetry++
  }

  if (!sourceValidation.ok && hallucinationRetry >= MAX_HALLUCINATION_RETRIES) {
    logWarn("[resume-generation]", "Hallucination validation still failing after retries — proceeding with warnings", { warnings: sourceValidation.warnings })
  }

  if (!validation.ok) {
    logWarn("[resume-generation]", "Validator rejected first pass; issuing corrective retry", { issues: validation.issues })
    const corrective = `CORRECTIVE PASS — your previous attempt failed validation with these issues:
${validation.issues.map((i) => `- ${i}`).join("\n")}

Regenerate the entire HTML, fixing every issue listed above. Do not skip any. Output ONLY the corrected HTML.`
    content = await callModel(corrective)
    validation = validateGeneratedResume(content)
    if (!validation.ok) {
      logWarn("[resume-generation]", "Validator still failing after corrective pass — proceeding anyway", { issues: validation.issues })
    }
  }

  const styleComment = content.match(/<!--\s*resume-style:\s*(\w+)\s*-->/)?.[1] ?? "unknown"
  logInfo("[resume-generation]", "Resume HTML generated", { style: styleComment, contentLength: content.length, validatorOk: validation.ok })

  return content
}

interface ValidationResult {
  ok: boolean
  issues: string[]
}

/**
 * Pre-flight check on generated HTML against rules that directly drive evaluation score.
 * Cheap regex/heuristic — runs locally, no AI call.
 */
function validateGeneratedResume(html: string): ValidationResult {
  const issues: string[] = []
  const lower = html.toLowerCase()

  // Support multiple languages for section headings
  const headingSets = [
    ["professional summary", "experience", "education", "skills"], // English
    ["resumo profissional", "experiência", "formação", "competências"], // Portuguese
    ["resumen profesional", "experiencia", "educación", "habilidades"], // Spanish
    ["résumé professionnel", "expérience", "formation", "compétences"], // French
    ["professionelle zusammenfassung", "berufserfahrung", "bildung", "fähigkeiten"], // German
  ]

  // Check if at least one heading set is fully present
  const hasCompleteHeadingSet = headingSets.some(set =>
    set.every(heading => lower.includes(heading))
  )

  if (!hasCompleteHeadingSet) {
    issues.push("Missing required section headings. Must use one complete set: English (Professional Summary, Experience, Education, Skills), Portuguese (Resumo Profissional, Experiência, Formação, Competências), Spanish (Resumen Profesional, Experiencia, Educación, Habilidades), French (Résumé Professionnel, Expérience, Formation, Compétences), or German (Professionelle Zusammenfassung, Berufserfahrung, Bildung, Fähigkeiten).")
  }

  const dutyPhrases = ["responsible for", "worked on", "helped with", "duties included", "tasked with", "in charge of"]
  for (const phrase of dutyPhrases) {
    if (lower.includes(phrase)) {
      issues.push(`Duty language detected: "${phrase}". Replace with action-verb + outcome + metric.`)
    }
  }

  const liMatches = html.match(/<li\b[^>]*>[\s\S]*?<\/li>/gi) ?? []
  if (liMatches.length === 0) {
    issues.push("No <li> bullets found — Experience section appears empty.")
  } else if (liMatches.length > 14) {
    issues.push(`Too many bullets (${liMatches.length}). Cap at 12 across all roles.`)
  }

  const metricRegex = /(\d|%|\$|€|\bk\b|\bm\b|\bb\b)/i
  const unquantified: string[] = []
  for (const li of liMatches) {
    const text = li.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
    if (!metricRegex.test(text)) {
      unquantified.push(text.slice(0, 80))
    }
  }
  if (unquantified.length > liMatches.length * 0.5) {
    issues.push(`${unquantified.length}/${liMatches.length} bullets lack a metric — aim for ≥60% quantified: ${unquantified.slice(0, 3).map((t) => `"${t}"`).join(", ")}${unquantified.length > 3 ? ", …" : ""}.`)
  }

  if (/<style[\s>]/i.test(html)) {
    issues.push("Found <style> block. Use inline style attributes only.")
  }
  if (/<script[\s>]/i.test(html)) {
    issues.push("Found <script> tag. Scripts are forbidden.")
  }
  if (/<svg[\s>]/i.test(html)) {
    issues.push("Found <svg> tag. SVG is forbidden.")
  }

  // Validate <img> tags — only base64 data URIs are allowed (no external images)
  const imgMatches = html.match(/<img\b[^>]*src\s*=\s*["']([^"']*)["'][^>]*>/gi) || []
  for (const img of imgMatches) {
    const srcMatch = img.match(/src\s*=\s*["']([^"']*)["']/i)
    if (srcMatch && !srcMatch[1]!.startsWith("data:image/")) {
      issues.push("Found <img> with external src. Only base64 data URI images are allowed for profile photos.")
    }
  }

  if (!/<!--\s*resume-style:\s*(modern|classic|minimal|corporate|vibrant)\s*-->/i.test(html)) {
    issues.push("Missing or invalid style comment. Must emit <!-- resume-style: STYLE_NAME --> (one of: modern, classic, minimal, corporate, vibrant).")
  }

  // Soft check: design sophistication (informational, does not block)
  const hasGradient = /linear-gradient|radial-gradient/i.test(html)
  const hasShadow = /box-shadow/i.test(html)
  const hasBorderLeft = /border-left/i.test(html)
  const hasLetterSpacing = /letter-spacing/i.test(html)
  if (!hasGradient && !hasShadow && !hasBorderLeft && !hasLetterSpacing) {
    logWarn("[resume-generation]", "Design sophistication warning: output lacks advanced CSS styling (gradients, shadows, border accents, letter-spacing). Output may look flat.")
  }

  return { ok: issues.length === 0, issues }
}

/**
 * Validates that generated content matches the source resume data.
 * Detects hallucinations (invented names, companies, facts).
 */
function validateContentMatchesSource(
  html: string,
  formData: ResumeGenerationInput["formData"],
  sourceText?: string
): { ok: boolean; warnings: string[] } {
  const warnings: string[] = []
  const htmlLower = html.toLowerCase()

  // Extract name from HTML (likely in <h1> or at the start)
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  const extractedName = h1Match ? h1Match[1].replace(/<[^>]+>/g, "").trim() : ""

  // Check if the name from formData appears in the generated output
  const expectedName = formData?.fullName?.trim().toLowerCase() || ""
  if (expectedName && extractedName) {
    const extractedNameLower = extractedName.toLowerCase()
    // Simple check: expected name should be a substring of extracted name
    if (!extractedNameLower.includes(expectedName) && !expectedName.includes(extractedNameLower)) {
      warnings.push(`Name mismatch: expected "${formData.fullName}" but found "${extractedName}" in output`)
    }
  }

  // If we have source text, verify companies appear in it
  if (sourceText && formData?.experience) {
    const sourceLower = sourceText.toLowerCase()
    for (const exp of formData.experience) {
      const company = exp.company?.trim().toLowerCase()
      if (company && !sourceLower.includes(company)) {
        warnings.push(`Company "${exp.company}" from experience not found in source resume text — may be hallucinated`)
      }
    }
  }

  // Professional Summary grounding check: extract the summary section and flag any
  // quantified claim (%, $, years, headcount) that does not appear in the source.
  // This is the enforcement layer for the no-fabrication rule — summaries are the
  // #1 place models invent plausible-sounding metrics.
  if (sourceText) {
    const summaryText = extractSummarySectionText(html)
    if (summaryText) {
      const claims = extractQuantifiedClaims(summaryText)
      const sourceLower = sourceText.toLowerCase()
      for (const claim of claims) {
        // Require the number AND its unit to co-occur in the source. Checking the bare
        // number alone would false-positive on dates/addresses (e.g. "8" matching "2018").
        if (!claim.foundIn(sourceLower)) {
          warnings.push(`Professional Summary contains "${claim.raw}" — not supported by source resume; likely fabricated`)
        }
      }
    }
  }

  return { ok: warnings.length === 0, warnings }
}

/**
 * Extract the Professional Summary section's visible text from generated HTML.
 * Handles EN/PT/ES/FR/DE heading variants. Returns "" if not found.
 */
function extractSummarySectionText(html: string): string {
  // Heading variants the model is liable to emit for the summary section. Include the
  // single-word forms ("summary", "profile", "about", "objective", "resumo", "perfil")
  // because the model sometimes deviates from the instructed "Professional Summary".
  const headingAlt = "(?:professional summary|summary|profile|about me|about|objective|resumo profissional|resumo|perfil|resumen profesional|resumen|résumé professionnel|professionelle zusammenfassung)"
  // Match a heading element containing one of the variants, then capture until the next heading.
  const re = new RegExp(`<h[1-6][^>]*>\\s*${headingAlt}\\s*</h[1-6]>([\\s\\S]*?)(?:<h[1-6]|</section>|</body|$)`, "i")
  const m = html.match(re)
  if (!m) return ""
  return m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

interface QuantifiedClaim {
  raw: string
  /** Returns true if this claim (number + unit) is supported by the source text. */
  foundIn: (sourceLower: string) => boolean
}

/**
 * Pull quantified claims out of summary text. Each claim knows how to verify itself
 * against the source (number + unit co-occurrence within a window, to avoid false
 * positives like matching "8" inside "2018"). Conservative pattern set: only flags
 * numbers attached to a unit (%, $, years/yrs, or people/team/users counts + M/K/mil).
 */
function extractQuantifiedClaims(text: string): QuantifiedClaim[] {
  const claims: QuantifiedClaim[] = []
  // Number token optionally followed by a FULL-WORD multiplier only (million/billion/
  // thousand). Single-letter m/k/b are deliberately omitted: they'd be captured off the
  // first letter of following words ("5 months" -> "5m"), and a single letter then
  // matches inside almost any prose word, making fabricated "$5M"/"10K" claims pass.
  const NUM = "(\\d[\\d,.]*)\\s*(million|billion|thousand)?"
  const add = (re: RegExp, unitWords: string[]) => {
    for (const m of text.matchAll(re)) {
      const raw = m[0].trim()
      const number = (m[1] ?? "").toLowerCase()
      const multiplier = (m[2] ?? "").toLowerCase()
      if (!number) continue
      claims.push({
        raw,
        foundIn: (src) => {
          // Scan EVERY occurrence of the number — not just the first, which in a resume
          // usually sits inside an unrelated year/phone number ("2018"). Bidirectional
          // ±30 window so "$5" (symbol before) and "5%" (symbol after) both resolve.
          // multiplier is now a full word, so includes() can't match inside another word.
          let idx = src.indexOf(number)
          while (idx !== -1) {
            const window = src.slice(Math.max(0, idx - 30), idx + number.length + 30)
            if (multiplier && window.includes(multiplier)) return true
            if (unitWords.some((u) => window.includes(u))) return true
            idx = src.indexOf(number, idx + number.length)
          }
          return false
        },
      })
    }
  }
  add(new RegExp(`${NUM}\\s*%`, "gi"), ["%"])
  add(new RegExp(`\\$\\s*${NUM}`, "gi"), ["$", "€", "eur", "usd"])
  add(new RegExp(`${NUM}\\s*\\+?\\s*(?:years?|yrs?)`, "gi"), ["year", "yrs", "ano", "anos", "años", "jahr", "jahre"])
  add(new RegExp(`${NUM}\\s*\\+?\\s*(?:users?|customers?|clients?|people|team\\s*members?|employees?)`, "gi"), ["user", "customer", "client", "people", "team", "employee", "membro", "cliente", "utilizador"])
  return claims
}

// CRITERION_FIX_TEMPLATES and CRITERIA_WEIGHTS imported from shared-templates.ts (single source of truth).

function buildEvaluationBlock(input: ResumeGenerationInput): string {
  const ctx = input.evaluationContext
  if (!ctx) return ""

  const isRetry = input.iteration > 0

  // Per-criterion fix directives — sorted by weight (highest impact first)
  const fixDirectives: string[] = []
  let fixIndex = 1

  // Sort weak criteria by weight descending (highest impact fixes first)
  const sortedWeakCriteria = [...(ctx.weakCriteria ?? [])].sort((a, b) => {
    const weightA = CRITERIA_WEIGHTS[a.id] || 0
    const weightB = CRITERIA_WEIGHTS[b.id] || 0
    return weightB - weightA
  })

  for (const c of sortedWeakCriteria) {
    const weight = CRITERIA_WEIGHTS[c.id] || 0
    const currentScore = c.score || 0
    const potentialGain = Math.round((10 - currentScore) * weight / 10)
    const subBullets = c.subDimensions.length > 0
      ? c.subDimensions.map((sd) => `     • ${sd.label} (${sd.score}/10): ${sd.feedback}`).join("\n")
      : `     • ${c.feedback}`
    const actionTemplate = CRITERION_FIX_TEMPLATES[c.id] ?? "Rewrite the relevant section/bullets so this criterion scores 9+/10."
    fixDirectives.push(
      `${fixIndex}. [${c.label} — ${c.score}/10, weight=${weight}%, potential gain=+${potentialGain}pts, priority=${c.priority}]
${subBullets}
     ACTION: ${actionTemplate}`
    )
    fixIndex += 1
  }
  if (fixDirectives.length === 0) {
    for (const w of ctx.topWeaknesses) {
      fixDirectives.push(`${fixIndex}. ${w}`)
      fixIndex += 1
    }
  }

  // Concrete rewrite patterns - gives the model templates to copy.
  const rewritePatterns = `REWRITE PATTERNS (apply where bullets lack metrics or use duty language):
- "Managed team of engineers"        → "Led 8-engineer team, shipping 4 features/quarter."
- "Responsible for deployments"      → "Owned CI/CD for 3 services; cut deploy time 25→4 min (-84%)."
- "Worked on customer onboarding"    → "Rebuilt onboarding flow; lifted activation 32% over 90 days."
- "Helped with sales reporting"      → "Automated weekly sales reports, saving 6 hours/week across 4 reps."
- "Improved performance"             → "Optimized queries; cut p95 latency from 820ms to 140ms (-83%)."
- "Used AI tools"                    → "Leveraged ChatGPT to generate unit tests, achieving 85% coverage in 2 weeks."
- "Did automation work"              → "Built Python automation scripts; saved 15 hours/week for data team."
- "Worked with cloud"                → "Migrated 3 applications to AWS EC2; reduced infrastructure costs by 40%."
`

  const keywordsBlock = ctx.missingKeywords.length > 0
    ? `MISSING KEYWORDS — place EACH in the assigned location:
${ctx.missingKeywords.slice(0, 8).map((kw, i) => {
  const slot = i % 3 === 0 ? "Professional Summary" : i % 3 === 1 ? "Skills section" : "Experience bullet (most recent role)"
  return `- "${kw}" → ${slot}`
}).join("\n")}`
    : "No specific missing keywords identified."

  const strengthsBlock = ctx.strongCriteria?.length > 0
    ? ctx.strongCriteria.slice(0, 3).map((c) => `- ${c.label} (${c.score}/10) — preserve.`).join("\n")
    : ctx.topStrengths.slice(0, 3).map((s) => `- ${s}`).join("\n") || "- (none flagged)"

  const redFlagsBlock = ctx.redFlags.length > 0
    ? `\nCRITICAL RED FLAGS (must resolve in this attempt):\n${ctx.redFlags.map((f) => `- ${f}`).join("\n")}`
    : ""

  const quickWinsBlock = ctx.quickWins?.length > 0
    ? `\nQUICK WINS:\n${ctx.quickWins.slice(0, 5).map((qw) => `- ${qw}`).join("\n")}`
    : ""

  const retryHeader = isRetry
    ? `\n>>> RETRY ${input.iteration}/${input.maxIterations - 1} — previous attempt scored ${ctx.overallScore}/100 (ATS ${ctx.atsScore}/100). Target is 85+. Focus on highest-weight fixes first.\n`
    : ""

  return `
=== EVALUATION FEEDBACK ===
Current overall: ${ctx.overallScore}/100 (${ctx.readinessLevel}).  ATS: ${ctx.atsScore}/100.  Target: 90+.${retryHeader}

PRIORITY FIXES (apply each):
${fixDirectives.join("\n\n")}

${rewritePatterns}

${keywordsBlock}

PRESERVE THESE STRENGTHS:
${strengthsBlock}
${redFlagsBlock}${quickWinsBlock}
`
}
