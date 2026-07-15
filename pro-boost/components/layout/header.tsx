"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Sparkles, Menu, X } from "lucide-react"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { CreditBalance } from "@/components/credit-balance"
import { LanguageToggle } from "@/components/legal/language-toggle"
import { cn } from "@/lib/utils"
import { useLocale } from "@/hooks/use-locale"
import { resolveLinks, NAV_LINK_DEFS } from "@/lib/i18n/routes"
import { twinPath, hrefForLocale } from "@/lib/i18n/get-locale"

export function Header() {
  const { locale, t } = useLocale()
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const localeHome = hrefForLocale("/", locale)
  const nav = resolveLinks(NAV_LINK_DEFS, locale, t.header)

  const isActive = (href: string) =>
    href === localeHome ? pathname === href : pathname.startsWith(href)

  // Root layout sets <html lang> from the request header, but a shared layout
  // isn't re-rendered on soft navigation between / and /pt — keep lang in sync
  // client-side so screen readers/translation see the right locale.
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10)
    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  useEffect(() => {
    if (!drawerOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer()
    }
    document.addEventListener("keydown", handleKeyDown)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = ""
    }
  }, [drawerOpen, closeDrawer])

  return (
    <header
      className={cn(
        "sticky top-0 z-50 h-16 bg-background border-b border-border transition-shadow duration-200",
        scrolled && "shadow-sm"
      )}
    >
      <div className="container mx-auto px-4 h-full flex items-center justify-between">
        {/* Logo */}
        <Link
          href={localeHome}
          className="flex items-center gap-2 font-display font-bold text-xl tracking-tight hover:opacity-80 transition-opacity"
        >
          <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          <span>
            Pro{" "}
            <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Boost
            </span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1">
          {nav.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "relative px-3 py-2 text-sm font-medium transition-colors",
                isActive(href)
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
              {isActive(href) && (
                <span className="absolute bottom-0 left-3 right-3 h-0.5 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full" />
              )}
            </Link>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-3">
          <LanguageToggle
            currentLocale={locale}
            enHref={twinPath(pathname, "en")}
            ptHref={twinPath(pathname, "pt")}
          />
          <ThemeSwitcher />
          <CreditBalance />
        </div>

        {/* Mobile Actions */}
        <div className="md:hidden flex items-center gap-2">
          <LanguageToggle
            currentLocale={locale}
            enHref={twinPath(pathname, "en")}
            ptHref={twinPath(pathname, "pt")}
          />
          <ThemeSwitcher />
          <button
            className="flex items-center justify-center h-11 w-11 rounded-lg hover:bg-muted transition-colors"
            onClick={() => setDrawerOpen(true)}
            aria-label={t.header.openMenu}
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm md:hidden"
          onClick={closeDrawer}
          aria-hidden="true"
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={cn(
          "fixed top-0 right-0 z-50 h-full w-72 bg-background border-l border-border shadow-xl md:hidden transition-transform duration-300 ease-out",
          drawerOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="flex items-center justify-between px-4 h-16 border-b border-border">
          <span className="font-display font-bold text-lg">{t.header.menu}</span>
          <button
            className="flex items-center justify-center h-11 w-11 rounded-lg hover:bg-muted transition-colors"
            onClick={closeDrawer}
            aria-label={t.header.closeMenu}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex flex-col p-4 gap-2">
          {nav.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={closeDrawer}
              className={cn(
                "px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                isActive(href)
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="px-4 pt-2 border-t border-border mt-2">
          <div className="py-2">
            <CreditBalance />
          </div>
        </div>
      </div>
    </header>
  )
}
