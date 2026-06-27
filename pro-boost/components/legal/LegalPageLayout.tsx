import React from "react"
import Link from "next/link"

interface LegalPageLayoutProps {
  title: string
  description?: string
  lastUpdated?: string
  children: React.ReactNode
  navLinks?: { href: string; label: string }[]
}

export function LegalPageLayout({
  title,
  description,
  lastUpdated,
  children,
  navLinks = [
    { href: "/privacy-policy", label: "Privacy Policy" },
    { href: "/legal/dpia", label: "DPIA" },
    { href: "/legal/ai-act", label: "AI Act" },
    { href: "/legal/data-breach", label: "Data Breach" },
    { href: "/terms", label: "Terms" },
    { href: "/cookies", label: "Cookies" },
    { href: "/withdrawal", label: "Withdrawal" },
    { href: "/refund", label: "Refund Policy" },
    { href: "/data-rights", label: "Data Rights" },
    { href: "/imprint", label: "Imprint" },
    { href: "/data-processing-addendum", label: "DPA" },
  ],
}: LegalPageLayoutProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        {/* Header */}
        <header className="mb-8">
          <h1 className="text-3xl font-bold mb-2">{title}</h1>
          {description && (
            <p className="text-gray-600 dark:text-gray-400 mb-4">{description}</p>
          )}
          {lastUpdated && (
            <p className="text-sm text-muted-foreground mb-4">Last updated: {lastUpdated}</p>
          )}
          {/* Navigation Links */}
          <nav className="flex flex-wrap gap-2 text-sm">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 underline-offset-2 hover:underline"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </header>

        {/* Content */}
        <div className="space-y-6">{children}</div>
      </div>
    </div>
  )
}
