/**
 * Shared chrome strings (header, footer, cookie notice, theme switcher,
 * credit balance) for both locales. Both objects share the same shape so
 * TypeScript enforces complete coverage.
 */

import type { Locale } from "./get-locale"

interface ChromeStrings {
	header: {
		home: string
		resumeScoring: string
		pricing: string
		openMenu: string
		closeMenu: string
		menu: string
	}
	footer: {
		tagline: string
		copyright: string
		nif: string
		product: { scoring: string; pricing: string; evaluate: string }
		legal: {
			privacy: string
			terms: string
			cookies: string
			imprint: string
			withdrawal: string
			refund: string
			dataRights: string
			dpa: string
		}
	}
	cookie: {
		aria: string
		heading: string
		body1: string
		body2: string
		forDetails: string
		cookiePolicy: string
		privacyPolicy: string
		gotIt: string
	}
	theme: {
		light: string
		dark: string
		auto: string
		toggle: string
	}
	credit: {
		loading: string
		creditSingular: string
		creditPlural: string
		viewBalance: string
		balance: string
		total: string
		used: string
		remaining: string
		none: string
		buyMore: string
	}
	legalLayout: {
		lastUpdated: string
	}
	legalNav: {
		privacy: string
		dpia: string
		aiAct: string
		dataBreach: string
		terms: string
		cookies: string
		withdrawal: string
		refund: string
		dataRights: string
		imprint: string
		dpa: string
	}
}

const en: ChromeStrings = {
	header: {
		home: "Home",
		resumeScoring: "Resume Scoring",
		pricing: "Pricing",
		openMenu: "Open navigation menu",
		closeMenu: "Close navigation menu",
		menu: "Menu",
	},
	footer: {
		tagline: "AI-powered resume optimization",
		copyright: "© 2026 Pro Boost. All rights reserved.",
		nif: "NIF",
		product: {
			scoring: "Resume Scoring",
			pricing: "Pricing",
			evaluate: "Evaluate Resume",
		},
		legal: {
			privacy: "Privacy Policy",
			terms: "Terms",
			cookies: "Cookies",
			imprint: "Legal Notice",
			withdrawal: "Withdrawal",
			refund: "Refund Policy",
			dataRights: "Data Rights",
			dpa: "DPA",
		},
	},
	cookie: {
		aria: "Cookie consent",
		heading: "We use essential cookies",
		body1:
			"Pro Boost uses only essential cookies required for the site to function, including payment processing via Stripe.",
		body2:
			"We do not use analytics or marketing cookies, so there is nothing to opt out of — these cookies cannot be disabled.",
		forDetails: "For details, see our",
		cookiePolicy: "Cookie Policy",
		privacyPolicy: "Privacy Policy",
		gotIt: "Got it",
	},
	theme: {
		light: "Light",
		dark: "Dark",
		auto: "Auto",
		toggle: "Toggle theme",
	},
	credit: {
		loading: "Loading...",
		creditSingular: "credit",
		creditPlural: "credits",
		viewBalance: "View credit balance",
		balance: "Credit Balance",
		total: "Total purchased",
		used: "Used",
		remaining: "Remaining",
		none: "No credits remaining.",
		buyMore: "Buy more credits",
	},
	legalLayout: {
		lastUpdated: "Last updated",
	},
	legalNav: {
		privacy: "Privacy Policy",
		dpia: "DPIA",
		aiAct: "AI Act",
		dataBreach: "Data Breach",
		terms: "Terms",
		cookies: "Cookies",
		withdrawal: "Withdrawal",
		refund: "Refund Policy",
		dataRights: "Data Rights",
		imprint: "Legal Notice",
		dpa: "DPA",
	},
}

const pt: ChromeStrings = {
	header: {
		home: "Início",
		resumeScoring: "Pontuação de Currículo",
		pricing: "Preços",
		openMenu: "Abrir menu de navegação",
		closeMenu: "Fechar menu de navegação",
		menu: "Menu",
	},
	footer: {
		tagline: "Otimização de currículos com IA",
		copyright: "© 2026 Pro Boost. Todos os direitos reservados.",
		nif: "NIF",
		product: {
			scoring: "Pontuação de Currículo",
			pricing: "Preços",
			evaluate: "Avaliar Currículo",
		},
		legal: {
			privacy: "Política de Privacidade",
			terms: "Termos",
			cookies: "Cookies",
			imprint: "Aviso Legal",
			withdrawal: "Direito de Resolução",
			refund: "Política de Reembolso",
			dataRights: "Direitos de Dados",
			dpa: "Acordo de Tratamento de Dados",
		},
	},
	cookie: {
		aria: "Consentimento de cookies",
		heading: "Usamos cookies essenciais",
		body1:
			"O Pro Boost utiliza apenas cookies essenciais necessários ao funcionamento do site, incluindo o processamento de pagamentos via Stripe.",
		body2:
			"Não utilizamos cookies de análise ou de marketing, pelo que não há nada para desativar — estes cookies não podem ser desativados.",
		forDetails: "Para mais detalhes, consulte a nossa",
		cookiePolicy: "Política de Cookies",
		privacyPolicy: "Política de Privacidade",
		gotIt: "Percebi",
	},
	theme: {
		light: "Claro",
		dark: "Escuro",
		auto: "Automático",
		toggle: "Alternar tema",
	},
	credit: {
		loading: "A carregar...",
		creditSingular: "crédito",
		creditPlural: "créditos",
		viewBalance: "Ver saldo de créditos",
		balance: "Saldo de Créditos",
		total: "Total comprado",
		used: "Utilizados",
		remaining: "Restantes",
		none: "Sem créditos restantes.",
		buyMore: "Comprar mais créditos",
	},
	legalLayout: {
		lastUpdated: "Última atualização",
	},
	legalNav: {
		privacy: "Política de Privacidade",
		dpia: "Avaliação de Impacto",
		aiAct: "Lei da IA",
		dataBreach: "Violação de Dados",
		terms: "Termos",
		cookies: "Cookies",
		withdrawal: "Direito de Resolução",
		refund: "Política de Reembolso",
		dataRights: "Direitos de Dados",
		imprint: "Aviso Legal",
		dpa: "Acordo de Tratamento de Dados",
	},
}

export type Strings = ChromeStrings

export const STRINGS: Record<Locale, ChromeStrings> = { en, pt }

export function getStrings(locale: Locale): Strings {
	return STRINGS[locale]
}
