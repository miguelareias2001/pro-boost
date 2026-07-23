import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site-url"
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pro Boost — AI Resume Scoring & Optimization",
    short_name: "Pro Boost",
    description:
      `Score your resume across ${CRITERIA_COUNT} criteria with AI, then get an ATS-optimized version.`,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#7c3aed",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
    ],
    categories: ["business", "productivity"],
    lang: "en",
    scope: SITE_URL,
  }
}
