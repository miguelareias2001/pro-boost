import type React from "react"
import type { Metadata } from "next"
import "./globals.css"
import { ThemeProvider } from "next-themes"
import ErrorBoundary from "@/components/error-boundary"
import WorkflowProgress from "@/components/workflow-progress"
import CookieConsentBanner from "@/components/cookie-consent"
import { COMPANY } from "@/lib/legal-constants"

export const metadata: Metadata = {
  title: "Pro Boost - AI Document Generator",
  description: "Generate professional resumes, business cards, and email signatures with AI",
  generator: 'Pro Boost v1.0'
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <ErrorBoundary>
            <WorkflowProgress />
            {children}
            <footer className="border-t mt-12 py-8 text-center text-xs text-muted-foreground space-y-3">
              <div className="flex flex-wrap gap-4 justify-center">
                <a className="hover:underline" href="/privacy-policy">Privacy</a>
                <a className="hover:underline" href="/cookies">Cookies</a>
                <a className="hover:underline" href="/terms">Terms</a>
                <a className="hover:underline" href="/imprint">Imprint</a>
                <a className="hover:underline" href="/data-processing-addendum">DPA</a>
              </div>
              <p>© {new Date().getFullYear()} {COMPANY.brandName}. All rights reserved.</p>
            </footer>
            <CookieConsentBanner />
          </ErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  )
}
