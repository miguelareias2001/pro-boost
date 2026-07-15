import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site-url"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // App-flow + internal routes — no static value for a crawler, and
      // /form, /generate, /checkout require a credit session.
      disallow: ["/api/", "/checkout", "/form", "/generate", "/styles"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
