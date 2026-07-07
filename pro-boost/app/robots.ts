import type { MetadataRoute } from "next"

const BASE = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://pro-boost.app"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // App-flow + internal routes — no static value for a crawler, and
      // /form, /generate, /checkout require a credit session.
      disallow: ["/api/", "/checkout", "/form", "/generate", "/styles"],
    },
    sitemap: `${BASE}/sitemap.xml`,
    host: BASE,
  }
}
