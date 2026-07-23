import type React from "react"
import type { Metadata } from "next"
import { headers } from "next/headers"
import "./globals.css"
import { ThemeProvider } from "next-themes"
import ErrorBoundary from "@/components/error-boundary"
import CookieConsentBanner from "@/components/cookie-consent"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Toaster } from "@/components/ui/sonner"
import { Analytics } from "@/components/analytics"
import { SITE_URL } from "@/lib/site-url"
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates"
import type { Locale } from "@/lib/i18n/get-locale"

const SITE_NAME = "Pro Boost"

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Pro Boost — AI Resume Scoring & Optimization",
    template: `%s · ${SITE_NAME}`,
  },
  description:
    `Pro Boost scores your resume across ${CRITERIA_COUNT} criteria with AI, then generates an ATS-optimized version. EU-hosted, GDPR-compliant. €1.49 trial.`,
  keywords: [
    "resume review",
    "CV optimizer",
    "ATS resume check",
    "AI resume scorer",
    "resume scoring",
    "job application",
    "Portugal resume",
    "currículo",
    "pontuação de currículo",
  ],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  applicationName: SITE_NAME,
  alternates: {
    canonical: "/",
    languages: {
      en: "/",
      pt: "/pt/pontuacao-curriculo",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: ["pt_PT"],
    url: SITE_URL,
    siteName: SITE_NAME,
    title: "Pro Boost — AI Resume Scoring & Optimization",
    description:
      `Score your resume across ${CRITERIA_COUNT} criteria with AI, then get an ATS-optimized version. EU-hosted, GDPR-compliant.`,
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Pro Boost — AI Resume Scoring & Optimization",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pro Boost — AI Resume Scoring & Optimization",
    description:
      `Score your resume across ${CRITERIA_COUNT} criteria with AI, then get an ATS-optimized version.`,
    images: ["/og.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180" }],
  },
  manifest: "/manifest.webmanifest",
  robots: {
    googleBot: { "max-image-preview": "large" },
  },
  category: "career",
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Locale is set by middleware (x-path-locale) so <html lang> matches the route.
  const localeHeader = (await headers()).get("x-path-locale")
  const locale: Locale = localeHeader === "pt" ? "pt" : "en"

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <ErrorBoundary>
            <Header />
            <main className="min-h-[calc(100vh-4rem)]">{children}</main>
            <Footer />
            <CookieConsentBanner />
            <Analytics />
            <Toaster position="bottom-right" richColors closeButton />
          </ErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  )
}
