import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site-url"

/**
 * Static sitemap with hreflang. New zero-authority domain — hand Google the
 * canonical set of public, indexable pages. App/eval/form/generate/checkout are
 * app-flow routes that should NOT be indexed (gated, no static value for a crawler).
 */

type RouteMeta = {
  path: string
  priority: number
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]
  alternates?: { en: string; pt: string | null } // EN path + PT twin (null if no PT version)
}

// Public landing + legal pages worth indexing. /pt pages target Portuguese
// job-seekers (the primary market).
const ROUTES: RouteMeta[] = [
  { path: "", priority: 1.0, changeFrequency: "weekly", alternates: { en: "", pt: "/pt" } },
  { path: "/pricing", priority: 0.9, changeFrequency: "monthly", alternates: { en: "/pricing", pt: null } },
  { path: "/resume-scoring", priority: 0.9, changeFrequency: "monthly", alternates: { en: "/resume-scoring", pt: "/pt/pontuacao-curriculo" } },
  { path: "/pt/pontuacao-curriculo", priority: 0.8, changeFrequency: "monthly", alternates: { en: "/resume-scoring", pt: "/pt/pontuacao-curriculo" } },
  { path: "/terms", priority: 0.4, changeFrequency: "yearly", alternates: { en: "/terms", pt: "/pt/termos" } },
  { path: "/privacy-policy", priority: 0.4, changeFrequency: "yearly", alternates: { en: "/privacy-policy", pt: "/pt/politica-de-privacidade" } },
  { path: "/refund", priority: 0.4, changeFrequency: "yearly", alternates: { en: "/refund", pt: "/pt/politica-de-reembolso" } },
  { path: "/withdrawal", priority: 0.4, changeFrequency: "yearly", alternates: { en: "/withdrawal", pt: null } },
  { path: "/cookies", priority: 0.3, changeFrequency: "yearly", alternates: { en: "/cookies", pt: null } },
  { path: "/imprint", priority: 0.3, changeFrequency: "yearly", alternates: { en: "/imprint", pt: null } },
  { path: "/data-processing-addendum", priority: 0.3, changeFrequency: "yearly", alternates: { en: "/data-processing-addendum", pt: null } },
  { path: "/data-rights", priority: 0.3, changeFrequency: "yearly", alternates: { en: "/data-rights", pt: null } },
  { path: "/legal/ai-act", priority: 0.2, changeFrequency: "yearly", alternates: { en: "/legal/ai-act", pt: null } },
  { path: "/legal/dpia", priority: 0.2, changeFrequency: "yearly", alternates: { en: "/legal/dpia", pt: null } },
  { path: "/legal/data-breach", priority: 0.2, changeFrequency: "yearly", alternates: { en: "/legal/data-breach", pt: null } },
  { path: "/pt/termos", priority: 0.4, changeFrequency: "yearly", alternates: { en: "/terms", pt: "/pt/termos" } },
  { path: "/pt/politica-de-privacidade", priority: 0.4, changeFrequency: "yearly", alternates: { en: "/privacy-policy", pt: "/pt/politica-de-privacidade" } },
  { path: "/pt/politica-de-reembolso", priority: 0.4, changeFrequency: "yearly", alternates: { en: "/refund", pt: "/pt/politica-de-reembolso" } },
]

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map((r) => {
    const entry: MetadataRoute.Sitemap[number] = {
      url: `${SITE_URL}${r.path}`,
      lastModified: new Date(),
      changeFrequency: r.changeFrequency,
      priority: r.priority,
    }

    // Add hreflang alternates when defined
    if (r.alternates) {
      const languages: Record<string, string> = {
        en: `${SITE_URL}${r.alternates.en}`,
        "pt-PT": `${SITE_URL}${r.alternates.pt}`,
        "x-default": `${SITE_URL}${r.alternates.en}`,
      }
      // Remove null PT entries
      if (r.alternates.pt) {
        entry.alternates = { languages }
      } else {
        // Only EN exists
        entry.alternates = { languages: { en: languages.en, "x-default": languages["x-default"] } }
      }
    }

    return entry
  })
}
