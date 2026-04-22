import type React from "react"
import type { Metadata } from "next"
import "./globals.css"
import { ThemeProvider } from "next-themes"
import ErrorBoundary from "@/components/error-boundary"
import CookieConsentBanner from "@/components/cookie-consent"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Toaster } from "@/components/ui/sonner"

export const metadata: Metadata = {
  title: "Pro Boost - AI Resume Optimizer",
  description: "Evaluate and improve your resume with AI",
  generator: 'Pro Boost v1.0'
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
            <Toaster position="bottom-right" richColors closeButton />
          </ErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  )
}
