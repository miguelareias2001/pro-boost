import type { MetadataRoute } from "next"

const APP_URL = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://pro-boost.app"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pro Boost — AI Resume Scoring & Optimization",
    short_name: "Pro Boost",
    description:
      "Score your resume across 12 criteria with AI, then get an ATS-optimized version.",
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
    scope: APP_URL,
  }
}
