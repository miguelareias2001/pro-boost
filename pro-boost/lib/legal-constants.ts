/**
 * LEGAL INFORMATION CONSTANTS
 *
 * Centralizes all contact details, company information, and legal text
 * used across legal pages, checkout, and compliance components.
 */

// ============================================================================
// COMPANY INFORMATION
// ============================================================================

export const COMPANY = {
  fullName: "Miguel Moreira Areias",
  brandName: "Pro Boost",
  nif: "267363869",
  registration: "N/A — Empresário em Nome Individual (identificado pelo NIF acima)",
}

// ============================================================================
// CONTACT INFORMATION
// ============================================================================

export const CONTACT = {
  email: "info@pro-boost.pt",
  privacyEmail: "info@pro-boost.pt", // Dedicated GDPR contact (update if separate alias created)
  phone: undefined as string | undefined,
  address: {
    street: "Rua Santa Luzia, 825",
    postalCode: "4250-420",
    city: "Porto",
    country: "Portugal",
  },
}

// ============================================================================
// BUSINESS DETAILS
// ============================================================================

export const BUSINESS = {
  activityPT: "Serviços de tecnologia e desenvolvimento de software.",
  activityEN: "Technology and software development services.",
  hostingProvider: "Vercel",
  hostingPrivacyPolicy: "https://vercel.com/privacy",
}

// ============================================================================
// PAYMENT & PRICING
// ============================================================================

export const PRICING = {
  refundPolicy: `
    Due to the nature of AI-generated digital documents, refunds are generally not available
    once the resume has been generated, except in cases of:
    technical failure on our part preventing document delivery,
    duplicate charges for the same service,
    or other exceptional circumstances at our discretion.
    Credits are non-refundable once consumed as part of a credit pack purchase.
  `,
  currency: "EUR",
  currencySymbol: "€",
  vatStatus: "Prices do not include VAT. Pro Boost operates under the Portuguese small business VAT exemption (Art. 53 CIVA). No VAT is charged or collected.",
}

// ============================================================================
// CHECKOUT CONSENT
// ============================================================================

export const CHECKOUT = {
  termsLabel: "I have read and agree to the {terms} and {privacyPolicy}",
  withdrawalLabel:
    "I consent to immediate delivery of this digital service and acknowledge that I lose my 14-day right of withdrawal under EU law once delivery begins.",
  ageLabel: "I confirm that I am at least 16 years old.",
}

// ============================================================================
// WITHDRAWAL / RIGHT OF WITHDRAWAL
// ============================================================================

export const WITHDRAWAL = {
  periodDays: 14,
  procedure: `To exercise your right of withdrawal, please notify us by email at ${CONTACT.email} with the subject line "Withdrawal Request", including your name, email address, payment ID, and date of purchase.`,
  refundPeriodDays: 14,
  digitalContentException:
    "For digital content (AI resume evaluations and generated documents), the right of withdrawal is waived when you consent to immediate delivery at checkout, as permitted by Directive 2011/83/EU Article 16(m).",
}

// ============================================================================
// GDPR / DATA PROTECTION
// ============================================================================

export const GDPR = {
  contactEmail: CONTACT.privacyEmail,
  responseTimeDays: 30,
  rightsPage: "/data-rights",
  rights: [
    { article: "15", name: "Right of Access", description: "You can request a copy of the personal data we hold about you." },
    { article: "16", name: "Right to Rectification", description: "You can request correction of inaccurate personal data." },
    { article: "17", name: "Right to Erasure", description: "You can request deletion of your personal data ('right to be forgotten')." },
    { article: "18", name: "Right to Restriction", description: "You can request that we restrict processing of your data in certain circumstances." },
    { article: "20", name: "Right to Data Portability", description: "You can request your data in a structured, machine-readable format." },
    { article: "21", name: "Right to Object", description: "You can object to processing of your data based on legitimate interests." },
    { article: "22", name: "Right Regarding Automated Decisions", description: "You have rights regarding automated decision-making and profiling." },
  ] as const,
}

export type GdprRequestType = "access" | "rectification" | "erasure" | "restriction" | "portability" | "objection" | "automated-decisions"

// ============================================================================
// AGE VERIFICATION
// ============================================================================

export const AGE = {
  minimumAge: 16,
  reason: "GDPR requires data subjects to be at least 16 years old for consent-based processing in Portugal.",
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
    name: "LLMBase (LLMBase GmbH, Germany)",
    purpose: "AI inference for resume evaluation and generation (EU-hosted, GDPR-compliant)",
    privacyPolicy: "https://llmbase.ai/privacy",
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
  cnpd: {
    name: "Comissão Nacional de Proteção de Dados",
    url: "https://www.cnpd.pt",
  },
  odr: {
    name: "EU Online Dispute Resolution",
    url: "https://ec.europa.eu/consumers/odr",
  },
}

// ============================================================================
// LIVRO DE RECLAMAÇÕES (Electronic Complaints Book)
// DL 74/2017 — Required for businesses selling to consumers in Portugal
// ============================================================================

export const LIVRO_RECLAMACOES = {
  // TODO: Register at https://www.livroreclamacoes.pt and update this URL
  url: "https://www.livroreclamacoes.pt",
  label: "Livro de Reclamações",
  labelEN: "Complaints Book",
}

// ============================================================================
// RAL — RESOLUÇÃO ALTERNATIVA DE LITÍGIOS (Alternative Dispute Resolution)
// DL 144/2015 — Required to disclose RAL entity for consumer disputes
// ============================================================================

export const RAL = {
  // TODO: Register with a RAL entity (CIAB, CACC, or similar) and fill in details
  entityName: "", // e.g., "Centro de Arbitragem de Conflitos de Consumo"
  entityAddress: "",
  entityWebsite: "",
  entityEmail: "",
}

// ============================================================================
// DATA RETENTION PERIODS
// ============================================================================

export const DATA_RETENTION = {
  paymentData: { period: "10 years", reason: "Portuguese tax obligation" },
  emailForRecovery: { period: "Until credits consumed + 90 days", reason: "Credit recovery service" },
  resumeText: { period: "Not stored", reason: "Transient AI processing only — text is not persisted server-side" },
  creditTokens: { period: "90 days", reason: "JWT token expiry period" },
  consentCookies: { period: "180 days", reason: "Cookie consent validity" },
  evaluationResults: { period: "Not stored server-side", reason: "Results are delivered to the user client-side only" },
  stripeMetadata: { period: "Duration of Stripe account", reason: "Stripe retains payment records per their own policy" },
}

// ============================================================================
// LEGAL DOCUMENT DATES
// ============================================================================

export const LEGAL_DATES = {
  lastUpdated: "May 2026",
  effectiveDate: "May 2026",
}
