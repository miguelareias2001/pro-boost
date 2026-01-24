/**
 * Centralized pricing configuration for Pro Boost
 * Updated: 2025-10-19
 * Strategy: Volume-driven with bundle incentives for EU market
 */

import type { DocumentType } from "./types"

export const PRICING = {
	// Individual prices in EUR
	individual: {
		resume: 4.99,
		"business-card": 3.99,
		"email-signature": 3.99,
	},

	// Bundle pricing
	bundles: {
		all: 8.99, // Complete Professional Package (save €3.98 = 30% off)
		resumeCard: 7.99, // Resume + Business Card (save €1.99)
		cardEmail: 6.98, // Business Card + Email Signature (save €1.00)
	},

	// Additional services (standalone, no bundles)
	services: {
		"resume-evaluation": 3.99, // AI-powered resume evaluation with human-studied criteria
	},

	// Follow-up discounts (applied after evaluation)
	followUp: {
		discount: 0.15, // 15% discount for post-evaluation generation
		resumeAfterEval: 4.24, // €4.24 after 15% discount (4.99 * 0.85)
	},

	currency: "EUR",
	symbol: "€",
} as const

/**
 * Calculate the price for selected document types
 * Automatically applies bundle discounts
 */
export function calculatePrice(types: DocumentType[]): number {
	// Remove duplicates and sort for consistent comparison
	const uniqueTypes = Array.from(new Set(types)).sort()

	// Complete bundle: all 3 documents
	if (uniqueTypes.length === 3) {
		return PRICING.bundles.all
	}

	// Resume + Business Card combo
	if (uniqueTypes.length === 2) {
		if (
			uniqueTypes.includes("resume") &&
			uniqueTypes.includes("business-card")
		) {
			return PRICING.bundles.resumeCard
		}

		// Business Card + Email Signature combo
		if (
			uniqueTypes.includes("business-card") &&
			uniqueTypes.includes("email-signature")
		) {
			return PRICING.bundles.cardEmail
		}
	}

	// Individual prices
	if (uniqueTypes.length === 1) {
		const type = uniqueTypes[0]
		return PRICING.individual[type]
	}

	return 0
}

/**
 * Convert EUR to cents for Stripe (Stripe requires amounts in cents)
 */
export function euroToCents(amount: number): number {
	return Math.round(amount * 100)
}

/**
 * Get price breakdown for display
 */
export interface PriceBreakdown {
	subtotal: number
	discount: number
	total: number
	savings: number
}

export function getPriceBreakdown(types: DocumentType[]): PriceBreakdown {
	const uniqueTypes = Array.from(new Set(types))
	let subtotal = 0
	let discount = 0

	// Calculate what they would pay individually
	uniqueTypes.forEach((type) => {
		subtotal += PRICING.individual[type]
	})

	// Calculate actual price with bundle
	const total = calculatePrice(types)
	discount = subtotal - total

	return {
		subtotal,
		discount,
		total,
		savings: discount > 0 ? Math.round((discount / subtotal) * 100) : 0,
	}
}

/**
 * Format price for display
 */
export function formatPrice(amount: number): string {
	return `${PRICING.symbol}${amount.toFixed(2)}`
}

/**
 * Get resume generation price after evaluation discount
 */
export function getResumePriceAfterEval(): number {
	return PRICING.followUp.resumeAfterEval
}

/**
 * Calculate price for a document type with optional evaluation discount
 */
export function getDocumentPrice(
	type: DocumentType,
	hasEvaluationContext: boolean = false
): number {
	if (type === "resume" && hasEvaluationContext) {
		return getResumePriceAfterEval()
	}
	return PRICING.individual[type]
}
