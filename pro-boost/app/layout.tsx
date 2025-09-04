import type React from "react"
import type { Metadata } from "next"
import "./globals.css"
import { ThemeProvider } from "next-themes"
import ErrorBoundary from "@/components/error-boundary"
import WorkflowProgress from "@/components/workflow-progress"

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
          </ErrorBoundary>
        </ThemeProvider>
      </body>
    </html>
  )
}
