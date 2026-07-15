import React from "react"
import Link from "next/link"
import { resolveLinks, LEGAL_NAV_DEFS } from "@/lib/i18n/routes"
import { getStrings } from "@/lib/i18n/strings"
import type { Locale } from "@/lib/i18n/get-locale"

interface LegalPageLayoutProps {
  title: string
  description?: string
  lastUpdated?: string
  /** Page locale. When set, the legal sub-nav is rendered with correct labels + PT hrefs. */
  locale?: Locale
  /** Optional override; otherwise the nav is derived from `locale`. */
  navLinks?: { href: string; label: string }[]
  children: React.ReactNode
}

export function LegalPageLayout({
  title,
  description,
  lastUpdated,
  locale = "en",
  navLinks,
  children,
}: LegalPageLayoutProps) {
  const t = getStrings(locale)
  const links = navLinks ?? resolveLinks(LEGAL_NAV_DEFS, locale, t.legalNav)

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
            <p className="text-sm text-muted-foreground mb-4">{t.legalLayout.lastUpdated}: {lastUpdated}</p>
          )}
          {/* Navigation Links */}
          <nav className="flex flex-wrap gap-2 text-sm">
            {links.map((link) => (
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
