import Script from "next/script"

/**
 * Privacy-friendly analytics via self-hosted Umami (anonymous, cookie-less).
 *
 * Renders ONLY when NEXT_PUBLIC_UMAMI_WEBSITE_ID + NEXT_PUBLIC_UMAMI_SRC are set.
 * Umami in its default anonymous mode:
 *   - sets NO cookies
 *   - collects no personal data (no email, no cross-site tracking)
 *   - aggregates pageviews only
 *
 * Disable by leaving the env vars unset — the component renders nothing and the
 * "no analytics" policy copy stays accurate. Policy pages describe this honestly.
 *
 * Host Umami yourself on Railway (€0). See docs/SETUP_ANALYTICS.md.
 */
export function Analytics() {
  const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID
  const src = process.env.NEXT_PUBLIC_UMAMI_SRC // e.g. https://umami.example.com/script.js

  if (!websiteId || !src) return null

  return (
    <Script
      src={src}
      data-website-id={websiteId}
      data-do-not-track="true"
      data-cache="true"
      strategy="afterInteractive"
    />
  )
}
