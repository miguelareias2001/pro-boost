/**
 * Design tokens for the five resume presets.
 *
 * These were previously a prompt fixture: the model was shown the token values and asked to
 * write CSS that matched them, which made the visual design a per-generation lottery. They
 * are now plain data consumed by the deterministic renderer in `render-resume.ts` — same
 * tokens, but the CSS is produced by code, so identical input yields byte-identical output.
 *
 * Keep this file free of logic. It is data, and both the renderer and (for now) the legacy
 * prompt read from it, so a stray function here would end up serialized into a prompt.
 */

export const STYLE_PRESETS = {
  modern: {
    headerBg: "#3B82F6", accent: "#2563EB", text: "#111827",
    subtle: "#E5E7EB", separator: "#CBD5E1", cornerRadius: "12px",
    fontStack: "Arial, Helvetica, sans-serif",
    description: "Clean, contemporary, blue accents, rounded corners, subtle card shadows.",
    elements: "Blue header bar, card-like sections, modern typography, thin separators, generous spacing, skill chips.",
    industries: "tech, software, startups, data, digital product",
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
    sectionTitleCase: "uppercase",
  },
  classic: {
    headerBg: "#1E3A5F", accent: "#B8860B", text: "#1F2937",
    subtle: "#F3F4F6", separator: "#D1D5DB", cornerRadius: "2px",
    fontStack: "Georgia, 'Times New Roman', serif",
    description: "Traditional, formal, navy/gold, sharp corners, understated.",
    elements: "Dark navy header, gold accent rule, serif typography, structured two-line contact row.",
    industries: "finance, law, consulting, academia, government, banking",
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
    sectionTitleCase: "none",
  },
  minimal: {
    headerBg: "#111827", accent: "#6B7280", text: "#1F2937",
    subtle: "#F9FAFB", separator: "#E5E7EB", cornerRadius: "4px",
    fontStack: "Arial, Helvetica, sans-serif",
    description: "Ultra-minimal, monochrome, maximum whitespace, typographic hierarchy.",
    elements: "Black header, gray accents, extreme whitespace, thin 1px separators, no decorations.",
    industries: "design, UX, writing, journalism, architecture, arts",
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
    sectionTitleCase: "uppercase",
  },
  corporate: {
    headerBg: "#0F4C75", accent: "#E07A5F", text: "#1F2937",
    subtle: "#EBF4F8", separator: "#B0C4D8", cornerRadius: "6px",
    fontStack: "Arial, Helvetica, sans-serif",
    description: "Professional, trustworthy, deep blue/coral, structured sections.",
    elements: "Deep blue header, coral accent, light blue section backgrounds, structured layout.",
    industries: "healthcare, pharma, insurance, enterprise, operations, HR",
    headerGradient: "linear-gradient(135deg, #0F4C75, #0A3350)",
    sectionHeaderStyle: "background",
    sectionHeaderBorder: "0",
    shadow: "0 1px 4px rgba(0,0,0,0.06)",
    skillLayout: "chips",
    skillBackground: "#EBF4F8",
    contactLayout: "inline-pipe",
    letterSpacing: "0.01em",
    headerPadding: "18px 24px",
    sectionSpacing: "12px",
    bulletSpacing: "4px",
    nameFontSize: "20px",
    sectionTitleCase: "uppercase",
  },
  vibrant: {
    headerBg: "#059669", accent: "#F59E0B", text: "#111827",
    subtle: "#ECFDF5", separator: "#A7F3D0", cornerRadius: "8px",
    fontStack: "Arial, Helvetica, sans-serif",
    description: "Energetic, fresh, emerald/amber, warm and approachable.",
    elements: "Emerald header, amber accents, green-tinted section backgrounds, warm and dynamic.",
    industries: "marketing, sales, hospitality, retail, events, creative agencies",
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
    sectionTitleCase: "uppercase",
  },
} as const

export type StyleName = keyof typeof STYLE_PRESETS
export type StylePreset = (typeof STYLE_PRESETS)[StyleName]

export const STYLE_NAMES = Object.keys(STYLE_PRESETS) as StyleName[]

/**
 * Resolve any incoming style hint to a valid preset name, defaulting to modern.
 *
 * The hint reaches us from localStorage via formData.preferredStyle, so it is user-editable
 * and cannot be trusted to be one of the five names — an unknown value must fall back, never
 * index into the presets and yield undefined.
 */
export function resolveStyleName(name: string | undefined | null): StyleName {
  return name && Object.prototype.hasOwnProperty.call(STYLE_PRESETS, name)
    ? (name as StyleName)
    : "modern"
}
