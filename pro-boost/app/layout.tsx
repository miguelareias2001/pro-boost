import I18nProvider from "./i18n-provider";
import type React from "react"
import type { Metadata } from "next"
import "./globals.css"
import { ThemeProvider } from "next-themes"
import ErrorBoundary from "@/components/error-boundary"
import WorkflowProgress from "@/components/workflow-progress"
import CookieConsent from "react-cookie-consent";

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
          <I18nProvider>
            <ErrorBoundary>
              <WorkflowProgress />
              {children}
              <CookieConsent
                location="bottom"
                buttonText="I understand"
                cookieName="proBoostCookieConsent"
                style={{ background: "#2B373B" }}
                buttonStyle={{ color: "#4e503b", fontSize: "13px" }}
                expires={150}
              >
                This website uses cookies to enhance the user experience.{" "}
                <span style={{ fontSize: "10px" }}>
                  <a href="/privacy-policy">Privacy Policy</a>
                </span>
              </CookieConsent>
            </ErrorBoundary>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
