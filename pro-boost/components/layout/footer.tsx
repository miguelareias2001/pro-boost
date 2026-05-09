"use client"

import Link from "next/link"
import { Sparkles, FileText } from "lucide-react"
import { COMPANY, LIVRO_RECLAMACOES } from "@/lib/legal-constants"

const LEGAL_LINKS = [
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms" },
  { href: "/cookies", label: "Cookies" },
  { href: "/imprint", label: "Imprint" },
  { href: "/withdrawal", label: "Withdrawal" },
  { href: "/refund", label: "Refund Policy" },
  { href: "/data-rights", label: "Data Rights" },
  { href: "/data-processing-addendum", label: "DPA" },
] as const

export function Footer() {
  return (
    <footer className="bg-card/50 border-t border-border">
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
          {/* Brand */}
          <div className="space-y-2">
            <Link
              href="/"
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
              AI-powered resume optimization
            </p>
            <p className="text-xs text-muted-foreground">
              © 2026 Pro Boost. All rights reserved.
            </p>
            <p className="text-xs text-muted-foreground">
              {COMPANY.fullName} · NIF: {COMPANY.nif}
            </p>
          </div>

          {/* Legal Links */}
          <div className="flex flex-col gap-3">
            <nav className="flex flex-wrap gap-x-6 gap-y-2">
              {LEGAL_LINKS.map(({ href, label }) => (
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
              {LIVRO_RECLAMACOES.label}
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
