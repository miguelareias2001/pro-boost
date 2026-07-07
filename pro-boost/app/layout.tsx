import type React from "react"
import type { Metadata } from "next"
import "./globals.css"
import { ThemeProvider } from "next-themes"
import ErrorBoundary from "@/components/error-boundary"
import CookieConsentBanner from "@/components/cookie-consent"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Toaster } from "@/components/ui/sonner"
import { Analytics } from "@/components/analytics"

const APP_URL = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://pro-boost.app"
const SITE_NAME = "Pro Boost"

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "Pro Boost — AI Resume Scoring & Optimization",
    template: `%s · ${SITE_NAME}`,
  },
  description:
    "Pro Boost scores your resume across 12 criteria with AI, then generates an ATS-optimized version. EU-hosted, GDPR-compliant. €1.49 trial.",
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
  applicationName: "Pro Boost v1.0",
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
    url: APP_URL,
    siteName: SITE_NAME,
    title: "Pro Boost — AI Resume Scoring & Optimization",
    description:
      "Score your resume across 12 criteria with AI, then get an ATS-optimized version. EU-hosted, GDPR-compliant.",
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
      "Score your resume across 12 criteria with AI, then get an ATS-optimized version.",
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
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  category: "career",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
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
