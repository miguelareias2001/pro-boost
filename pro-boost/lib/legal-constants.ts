/**
 * LEGAL INFORMATION CONSTANTS
 *
 * Fill in all placeholder values with your actual information before production launch.
 * This file centralizes all contact details and company information used across legal pages.
 */

// ============================================================================
// COMPANY INFORMATION
// ============================================================================

export const COMPANY = {
  // Your full legal name (as empresário em nome individual)
  fullName: "Miguel Moreira Areias", // TODO: Replace with your full name

  // Your brand/freelancer name (how you present yourself to customers)
  brandName: "Pro Boost", // TODO: Replace with your brand name if different

  // NIF (Número de Identificação Fiscal) - Your Portuguese tax number
  nif: "267363869", // TODO: Replace with your actual NIF (9 digits)

  // Business registration details (if applicable)
  registration: "", // TODO: Add your empresário em nome individual registration details if applicable
}

// ============================================================================
// CONTACT INFORMATION
// ============================================================================

export const CONTACT = {
  // Primary contact email for legal inquiries
  email: "info@pro-boost.pt", // TODO: Replace with your actual email

  // Optional phone number for legal contact
  phone: undefined as string | undefined,


  // Full address
  address: {
    street: "Rua Santa Luzia, 825", // TODO: Replace with your street address
    postalCode: "4250-420", // TODO: Replace with your postal code
    city: "Porto", // TODO: Replace with your city
    country: "Portugal", // TODO: Replace with your country if not Portugal
  },

}

// ============================================================================
// BUSINESS DETAILS
// ============================================================================

export const BUSINESS = {
  // Activity description (bilingual PT/EN)
  activityPT: "Serviços de tecnologia e desenvolvimento de software.",
  activityEN: "Technology and software development services.",

  // Hosting provider
  hostingProvider: "Vercel", // TODO: Update if using a different host

  // Hosting provider privacy policy URL
  hostingPrivacyPolicy: "https://vercel.com/privacy",
}

// ============================================================================
// PAYMENT & PRICING
// ============================================================================

export const PRICING = {
  // Refund policy description
  refundPolicy: `
    Due to the nature of AI-generated digital documents, refunds are generally not available
    once the resume has been generated, except in cases of:
    technical failure on our part preventing document delivery,
    duplicate charges for the same service,
    or other exceptional circumstances at our discretion.
    Credits are non-refundable once consumed as part of a credit pack purchase.
  `,
  // TODO: Customize your refund policy above

  // Currency
  currency: "EUR",
  currencySymbol: "€",
}

// ============================================================================
// SUB-PROCESSORS (for DPA)
// ============================================================================

export const SUB_PROCESSORS = [
  {
    name: "Stripe, Inc.",
    purpose: "Payment processing",
    privacyPolicy: "https://stripe.com/privacy",
  },
  {
    name: "Together Computer, Inc.",
    purpose: "AI content generation/evaluation (Together AI API)",
    privacyPolicy: "https://www.together.ai/privacy",
  },
  {
    name: BUSINESS.hostingProvider,
    purpose: "Hosting infrastructure",
    privacyPolicy: BUSINESS.hostingPrivacyPolicy,
  },
]

// ============================================================================
// AUTHORITIES
// ============================================================================

export const AUTHORITIES = {
  // Portuguese Data Protection Authority (CNPD)
  cnpd: {
    name: "Comissão Nacional de Proteção de Dados",
    url: "https://www.cnpd.pt",
  },

  // EU Online Dispute Resolution
  odr: {
    name: "EU Online Dispute Resolution",
    url: "https://ec.europa.eu/consumers/odr",
  },
}

// ============================================================================
// LEGAL DOCUMENT DATES
// ============================================================================

export const LEGAL_DATES = {
  lastUpdated: "April 2026", // TODO: Update when you make changes
  effectiveDate: "April 2026",
}

// ============================================================================
// GLOSSARY OF ALL PLACEHOLDERS TO FILL
// ============================================================================
/**
 * CHECKLIST - Fill in these values before production launch:
 *
 * COMPANY.fullName         - Your full legal name
 * COMPANY.brandName        - Your brand name (if different from "Pro Boost")
 * COMPANY.nif              - Your 9-digit Portuguese NIF number
 * COMPANY.registration     - Your empresário em nome individual registration details
 *
 * CONTACT.email            - Your primary contact email
 * CONTACT.phone            - Your phone number (or remove if not used)
 * CONTACT.address.street   - Your street address
 * CONTACT.address.postalCode - Your postal code (XXXX-XXX format)
 * CONTACT.address.city     - Your city
 * CONTACT.address.country  - Your country
 *
 * BUSINESS.hostingProvider - Your hosting provider (Vercel, Netlify, etc.)
 *
 * PRICING.refundPolicy     - Your refund policy terms
 *
 * LEGAL_DATES.lastUpdated  - Date when legal documents were last updated
 */
