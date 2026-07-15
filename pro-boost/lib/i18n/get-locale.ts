/**
 * Locale detection + EN/PT route-twin resolution.
 *
 * Pro Boost uses a hybrid i18n model: static pages exist as duplicate
 * app/<slug> (EN) + app/pt/<slug> (PT) files. There is no [locale] segment,
 * so locale is derived from the URL path: a "/pt" or "/pt/..." path is PT,
 * everything else is EN.
 */

export type Locale = "en" | "pt"

export const DEFAULT_LOCALE: Locale = "en"

/** "/pt" or "/pt/..." → "pt"; otherwise "en". */
export function getLocaleFromPath(pathname: string): Locale {
  return pathname === "/pt" || pathname.startsWith("/pt/") ? "pt" : "en"
}

/**
 * EN → PT slug pairs for pages that HAVE a Portuguese version.
 * Add an entry here each time a PT page is created (per the migration phases).
 */
const PT_TWINS: Record<string, string> = {
  "/resume-scoring": "/pt/pontuacao-curriculo",
  "/privacy-policy": "/pt/politica-de-privacidade",
  "/terms": "/pt/termos",
  "/refund": "/pt/politica-de-reembolso",
  "/": "/pt",
}

const EN_TWINS: Record<string, string> = Object.fromEntries(
  Object.entries(PT_TWINS).map(([en, pt]) => [pt, en]),
)

/** Portuguese URL for an EN route, if a PT page exists; else null. */
export function ptTwinFor(enPath: string): string | null {
  return PT_TWINS[enPath] ?? null
}

/** Best-available href for `enPath` in the target locale (PT twin if it exists, else the EN path). */
export function hrefForLocale(enPath: string, locale: Locale): string {
  return locale === "pt" ? ptTwinFor(enPath) ?? enPath : enPath
}

/**
 * Locale-switch target for the LanguageToggle: the twin of `pathname` in the
 * other locale, falling back to that locale's home so we never 404.
 */
export function twinPath(pathname: string, target: Locale): string {
  const current = getLocaleFromPath(pathname)
  if (target === current) return pathname

  if (target === "pt") {
    // EN → PT: use the mapped twin, else PT home.
    return PT_TWINS[pathname] ?? "/pt"
  }

  // PT → EN: use the reverse-mapped twin, else strip the /pt prefix.
  return EN_TWINS[pathname] ?? (pathname.replace(/^\/pt/, "") || "/")
}
