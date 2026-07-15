"use client"

import { usePathname } from "next/navigation"
import { getLocaleFromPath, type Locale } from "@/lib/i18n/get-locale"
import { getStrings, type Strings } from "@/lib/i18n/strings"

/**
 * Client hook: derive the active locale from the current pathname and return
 * the bound chrome string dictionary. Used by Header, Footer, CookieConsent,
 * ThemeSwitcher, CreditBalance so one shell serves both locales.
 */
export function useLocale(): { locale: Locale; t: Strings } {
	const pathname = usePathname()
	const locale = getLocaleFromPath(pathname ?? "/")
	return { locale, t: getStrings(locale) }
}
