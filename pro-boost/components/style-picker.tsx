"use client"

import { CheckCircle2 } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Template-preset picker for the 5 STYLE_PRESETS in resume-generation.ts.
 * These presets are fully built server-side but were never surfaced in the UI.
 * MVP: visual swatches (no live preview) — ships ~80% of the value per the
 * day-1 audit. Still 1 generation per credit; zero AI-cost increase.
 */

export type StylePresetId = "modern" | "classic" | "minimal" | "corporate" | "vibrant"

interface PresetMeta {
	id: StylePresetId
	label: string
	description: string
	industries: string
	// swatch colors mirroring STYLE_PRESETS header/accent
	header: string
	accent: string
}

const PRESETS: PresetMeta[] = [
	{
		id: "modern",
		label: "Modern",
		description: "Clean, contemporary. Blue accents, rounded corners, card sections.",
		industries: "Tech, software, startups",
		header: "#3B82F6",
		accent: "#2563EB",
	},
	{
		id: "classic",
		label: "Classic",
		description: "Traditional, formal. Navy & gold, serif, sharp corners.",
		industries: "Finance, law, consulting",
		header: "#1E3A5F",
		accent: "#B8860B",
	},
	{
		id: "minimal",
		label: "Minimal",
		description: "Understated, lots of whitespace. Monochrome, thin rules.",
		industries: "Design, creative, writing",
		header: "#111827",
		accent: "#6B7280",
	},
	{
		id: "corporate",
		label: "Corporate",
		description: "Professional, structured. Dark teal, conservative layout.",
		industries: "Enterprise, management, ops",
		header: "#0F766E",
		accent: "#0D9488",
	},
	{
		id: "vibrant",
		label: "Vibrant",
		description: "Bold, energetic. Purple/magenta gradient, modern type.",
		industries: "Marketing, media, sales",
		header: "#7C3AED",
		accent: "#C026D3",
	},
]

interface StylePickerProps {
	value?: string
	onChange: (style: StylePresetId) => void
}

export function StylePicker({ value, onChange }: StylePickerProps) {
	return (
		<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
			{PRESETS.map((preset) => {
				const selected = value === preset.id
				return (
					<button
						key={preset.id}
						type="button"
						onClick={() => onChange(preset.id)}
						aria-pressed={selected}
						className={cn(
							"relative text-left rounded-lg border p-3 transition-all hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary/40",
							selected
								? "border-primary ring-2 ring-primary/30 bg-primary/5"
								: "border-border bg-background",
						)}
					>
						{selected && (
							<CheckCircle2 className="absolute top-2 right-2 h-4 w-4 text-primary" />
						)}
						{/* Swatch preview */}
						<div
							className="h-10 w-full rounded-md mb-2 flex items-center justify-center"
							style={{
								background: `linear-gradient(135deg, ${preset.header}, ${preset.accent})`,
							}}
						>
							<span className="text-[10px] font-semibold uppercase tracking-wide text-white/90">
								Aa
							</span>
						</div>
						<p className="text-sm font-semibold">{preset.label}</p>
						<p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
							{preset.description}
						</p>
						<p className="text-[10px] text-muted-foreground/70 mt-1">
							{preset.industries}
						</p>
					</button>
				)
			})}
		</div>
	)
}

export { PRESETS as STYLE_PICKER_PRESETS }
