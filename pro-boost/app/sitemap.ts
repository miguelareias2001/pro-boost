import type { MetadataRoute } from "next"

/**
 * Static sitemap. New zero-authority domain — hand Google the canonical set of
 * public, indexable pages. App/eval/form/generate/checkout are app-flow routes
 * that should NOT be indexed (gated, no static value for a crawler).
 */
const BASE = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://pro-boost.app"

// Public landing + legal pages worth indexing. /pt pages target Portuguese
// job-seekers (the primary market).
const ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "", priority: 1.0, changeFrequency: "weekly" },
  { path: "/pricing", priority: 0.9, changeFrequency: "monthly" },
  { path: "/resume-scoring", priority: 0.9, changeFrequency: "monthly" },
  { path: "/pt/pontuacao-curriculo", priority: 0.8, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.4, changeFrequency: "yearly" },
  { path: "/privacy-policy", priority: 0.4, changeFrequency: "yearly" },
  { path: "/refund", priority: 0.4, changeFrequency: "yearly" },
  { path: "/withdrawal", priority: 0.4, changeFrequency: "yearly" },
  { path: "/cookies", priority: 0.3, changeFrequency: "yearly" },
  { path: "/imprint", priority: 0.3, changeFrequency: "yearly" },
  { path: "/data-processing-addendum", priority: 0.3, changeFrequency: "yearly" },
  { path: "/data-rights", priority: 0.3, changeFrequency: "yearly" },
  { path: "/legal/ai-act", priority: 0.2, changeFrequency: "yearly" },
  { path: "/legal/dpia", priority: 0.2, changeFrequency: "yearly" },
  { path: "/legal/data-breach", priority: 0.2, changeFrequency: "yearly" },
  { path: "/pt/termos", priority: 0.4, changeFrequency: "yearly" },
  { path: "/pt/politica-de-privacidade", priority: 0.4, changeFrequency: "yearly" },
  { path: "/pt/politica-de-reembolso", priority: 0.4, changeFrequency: "yearly" },
]

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map((r) => ({
    url: `${BASE}${r.path}`,
    lastModified: new Date(),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }))
}
