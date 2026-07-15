"use client"

import Link from "next/link"
import { Sparkles, FileText } from "lucide-react"
import { COMPANY, LIVRO_RECLAMACOES } from "@/lib/legal-constants"
import { useLocale } from "@/hooks/use-locale"
import { resolveLinks, PRODUCT_LINK_DEFS, LEGAL_LINK_DEFS } from "@/lib/i18n/routes"
import { hrefForLocale } from "@/lib/i18n/get-locale"

export function Footer() {
  const { locale, t } = useLocale()
  const localeHome = hrefForLocale("/", locale)
  const productLinks = resolveLinks(PRODUCT_LINK_DEFS, locale, t.footer.product)
  const legalLinks = resolveLinks(LEGAL_LINK_DEFS, locale, t.footer.legal)
  const complaintsLabel = locale === "pt" ? LIVRO_RECLAMACOES.label : LIVRO_RECLAMACOES.labelEN

  return (
    <footer className="bg-card/50 border-t border-border">
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
          {/* Brand */}
          <div className="space-y-2">
            <Link
              href={localeHome}
              className="flex items-center gap-2 font-display font-bold text-lg tracking-tight"
            >
              <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>
                Pro{" "}
                <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Boost
                </span>
              </span>
            </Link>
            <p className="text-sm text-muted-foreground">
              {t.footer.tagline}
            </p>
            <p className="text-xs text-muted-foreground">
              {t.footer.copyright}
            </p>
            <p className="text-xs text-muted-foreground">
              {COMPANY.fullName} · {t.footer.nif}: {COMPANY.nif}
            </p>
          </div>

          {/* Legal Links */}
          <div className="flex flex-col gap-3">
            <nav className="flex flex-wrap gap-x-6 gap-y-2">
              {productLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="text-sm font-medium text-foreground/80 hover:text-foreground transition-colors"
                >
                  {label}
                </Link>
              ))}
              <span className="hidden md:inline text-muted-foreground/40">·</span>
              {legalLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  {label}
                </Link>
              ))}
            </nav>

            {/* Livro de Reclamações */}
            <a
              href={LIVRO_RECLAMACOES.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <FileText className="h-3 w-3" />
              {complaintsLabel}
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
