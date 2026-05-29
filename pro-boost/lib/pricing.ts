/**
 * Credit pack pricing configuration for Pro Boost
 *
 * Each credit = 1 resume evaluation + 1 improved resume generation.
 * All prices in EUR.
 */

export const CREDIT_PACKS = {
	trial: {
		id: "trial",
		credits: 1,
		price: 1.49,
		label: "Trial",
		description: "Try it out — 1 resume evaluation + improved resume",
		savingsPercent: 0,
	},
	starter: {
		id: "starter",
		credits: 5,
		price: 3.99,
		label: "Starter",
		description: "5 resume evaluations + improved resumes",
		savingsPercent: 46,
	},
	standard: {
		id: "standard",
		credits: 15,
		price: 7.99,
		label: "Standard",
		description: "15 evaluations + improved resumes — perfect for active job seekers",
		savingsPercent: 64,
	},
	professional: {
		id: "professional",
		credits: 50,
		price: 14.99,
		label: "Professional",
		description: "50 evaluations + improved resumes — ideal for career coaches",
		savingsPercent: 80,
	},
} as const

export type PackId = keyof typeof CREDIT_PACKS
export type CreditPack = (typeof CREDIT_PACKS)[PackId]

/** Convert EUR amount to cents for Stripe (Stripe requires integer cents) */
export function euroToCents(amount: number): number {
	return Math.round(amount * 100)
}

/** Format a EUR amount for display (e.g. €2.00, €39.99) */
export function formatPrice(amount: number): string {
	return `€${amount.toFixed(2)}`
}

/** Get the price of a pack in Stripe-compatible cents */
export function getPackPriceInCents(packId: PackId): number {
	return euroToCents(CREDIT_PACKS[packId].price)
}

/** Calculate the per-credit price for a given pack */
export function getPerCreditPrice(packId: PackId): number {
	const pack = CREDIT_PACKS[packId]
	return pack.price / pack.credits
}

// ============================================================================
// VAT / PRICING TRANSPARENCY
// ============================================================================

// Update after consulting a Portuguese TOC (certified accountant)
// If VAT registered: set to true and update VAT_RATE
// If exempt under Art. 53 CIVA: keep as false
export const PRICES_INCLUDE_VAT = false
export const VAT_RATE = 0.23 // 23% standard rate in Portugal

export const VAT_STATUS_TEXT = PRICES_INCLUDE_VAT
	? `All prices include VAT at ${(VAT_RATE * 100).toFixed(0)}%.`
	: "Prices do not include VAT. Pro Boost operates under the Portuguese small business VAT exemption (Art. 53 CIVA). No VAT is charged."
