/**
 * Shared nav/footer route definitions.
 *
 * Each link is defined once by its canonical EN path + a label key that maps
 * into the chrome STRINGS dictionary. The locale-aware href (PT twin when it
 * exists, else the EN path) is resolved at render time via hrefForLocale.
 */

import { hrefForLocale, type Locale } from "./get-locale"

export interface LinkDef {
	enPath: string
	key: string
}

export const NAV_LINK_DEFS: LinkDef[] = [
	{ enPath: "/", key: "home" },
	{ enPath: "/resume-scoring", key: "resumeScoring" },
	{ enPath: "/pricing", key: "pricing" },
]

export const PRODUCT_LINK_DEFS: LinkDef[] = [
	{ enPath: "/resume-scoring", key: "scoring" },
	{ enPath: "/pricing", key: "pricing" },
	{ enPath: "/evaluate", key: "evaluate" },
]

export const LEGAL_LINK_DEFS: LinkDef[] = [
	{ enPath: "/privacy-policy", key: "privacy" },
	{ enPath: "/terms", key: "terms" },
	{ enPath: "/cookies", key: "cookies" },
	{ enPath: "/imprint", key: "imprint" },
	{ enPath: "/withdrawal", key: "withdrawal" },
	{ enPath: "/refund", key: "refund" },
	{ enPath: "/data-rights", key: "dataRights" },
	{ enPath: "/data-processing-addendum", key: "dpa" },
]

// Extended nav shown on legal pages themselves (includes the /legal/* compliance pages).
export const LEGAL_NAV_DEFS: LinkDef[] = [
	{ enPath: "/privacy-policy", key: "privacy" },
	{ enPath: "/legal/dpia", key: "dpia" },
	{ enPath: "/legal/ai-act", key: "aiAct" },
	{ enPath: "/legal/data-breach", key: "dataBreach" },
	{ enPath: "/terms", key: "terms" },
	{ enPath: "/cookies", key: "cookies" },
	{ enPath: "/withdrawal", key: "withdrawal" },
	{ enPath: "/refund", key: "refund" },
	{ enPath: "/data-rights", key: "dataRights" },
	{ enPath: "/imprint", key: "imprint" },
	{ enPath: "/data-processing-addendum", key: "dpa" },
]

/** Resolve link defs to {href, label} for a locale, looking labels up in the provided string map. */
export function resolveLinks(
	defs: LinkDef[],
	locale: Locale,
	labels: Record<string, string>,
): { href: string; label: string }[] {
	return defs.map((d) => ({
		href: hrefForLocale(d.enPath, locale),
		label: labels[d.key],
	}))
}
