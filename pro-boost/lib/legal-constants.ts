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
  // Railway hosts BOTH the application and the Redis (KV, cache, rate-limit,
  // anti-replay). Deployed in EU West (Amsterdam, Netherlands) — data stays in EU.
  // Railway Corp. is US-incorporated, so SCCs + DPA still required (Cloud Act exposure).
  // DPA signed via DocuSign 2026-06-21.
  hostingProvider: "Railway",
  hostingPrivacyPolicy: "https://railway.com/legal/privacy",
  hostingDpaUrl: "https://railway.com/legal/dpa",
  hostingCountry: "EU West — Amsterdam, Netherlands (Railway Corp. is US-incorporated; SCCs in place)",
  hostingThirdCountryTransfer: true,
  transferSafeguard: "Standard Contractual Clauses (SCCs) approved by the European Commission (Decision 2021/914), supplemented by the Railway Data Processing Agreement. Data is processed in Railway's EU West region (Amsterdam, Netherlands).",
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
// EU ARTIFICIAL INTELLIGENCE ACT (Regulation (EU) 2024/1689)
// Lean posture: Pro Boost is classified as a CANDIDATE-SIDE CV-improvement tool,
// NOT an employer-side recruitment/selection system (AI Act Annex III(4)).
// We nevertheless apply the transparency (Art. 50), AI-literacy (Art. 4) and
// human-oversight commitments shared by both readings.
// ============================================================================

export const AI_ACT = {
  regulation: "Regulation (EU) 2024/1689 — Artificial Intelligence Act",
  entryIntoForce: "1 August 2024",
  generalApplicationDate: "2 August 2026",
  literacyAndProhibitionsDate: "2 February 2025",
  classification:
    "Pro Boost is intended for use by job applicants (data subjects) to improve their own CVs. " +
    "Annex III(4) addresses AI used by employers for recruitment and selection of candidates " +
    "(targeted job ads, filtering applications, evaluating candidates). On that basis Pro Boost is " +
    "not classified as a high-risk AI system. This position is documented and will be revisited if " +
    "the intended use shifts toward employer-side screening.",
  // Art. 50 transparency: deployers must inform persons that they are interacting with an AI system.
  art50Statement:
    "You are interacting with an AI system. Pro Boost uses artificial intelligence to evaluate " +
    "resume text and generate improved resume documents. Outputs are AI-generated and must be " +
    "reviewed by you before use. You may request human review of any automated result.",
  // Art. 4 AI literacy (applied since 2 Feb 2025) — staff deploying AI must be sufficiently literate.
  art4Statement:
    "As a solo-operated service, the provider maintains AI literacy through documented training, " +
    "awareness of the AI Act obligations, and monitoring of model behaviour and outputs.",
  // Human oversight (Art. 14, applied proportionally for a non-high-risk deployer).
  humanOversightContact: CONTACT.privacyEmail,
  humanReviewResponseDays: 14,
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
    name: "Railway (Railway Corp.)",
    purpose: "Application hosting and Redis (evaluation cache, rate-limiting, anti-replay JTI store)",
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
// PERSONAL DATA BREACH RESPONSE (GDPR Art. 33 / 34 + Lei 58/2019)
// Personal data breach = a breach of security leading to accidental or unlawful
// destruction, loss, alteration, unauthorised disclosure of, or access to PD.
// Art. 33: notify CNPD within 72 hours of becoming aware (unless unlikely to result in risk).
// Art. 34: communicate to data subjects without undue delay if high risk.
// ============================================================================

export const BREACH = {
  cnpdNotificationDeadlineHours: 72,
  authority: AUTHORITIES.cnpd,
  severityLevels: {
    low: "Unlikely to result in a risk to the rights and freedoms of natural persons — no notification required (document internally).",
    medium: "Likely to result in a risk — notify CNPD within 72 hours (Art. 33).",
    high: "Likely to result in a HIGH risk — notify CNPD within 72 hours AND inform affected data subjects without undue delay (Art. 33 + 34).",
  } as const,
  runbookSteps: [
    "Detect & contain — stop the breach, preserve evidence.",
    "Assess — identify categories of data, number of subjects, likely risk (low/medium/high).",
    "Decide within 72h — notify CNPD if medium/high (Art. 33).",
    "Communicate to data subjects if high risk (Art. 34) — unless an exception under Art. 34(3) applies.",
    "Document — record all breaches (including those not notified) per Art. 33(5), retained for regulator inspection.",
    "Remediate & prevent — fix root cause, verify effectiveness.",
  ],
  // Internal escalation contact (doppelgänger of privacy contact for solo operator).
  escalationContact: CONTACT.privacyEmail,
}

// ============================================================================
// LIVRO DE RECLAMAÇÕES (Electronic Complaints Book)
// DL 74/2017 — Required for businesses selling to consumers in Portugal
// ============================================================================

export const LIVRO_RECLAMACOES = {
  url: "https://livroreclamacoes.pt/",
  label: "Livro de Reclamações",
  labelEN: "Complaints Book",
}

// ============================================================================
// RAL — RESOLUÇÃO ALTERNATIVA DE LITÍGIOS (Alternative Dispute Resolution)
// DL 144/2015 — Required to disclose RAL entity for consumer disputes
// ============================================================================

export const RAL = {
  // Stance: Pro Boost has NOT committed to a specific RAL entity (DL 144/2015).
  // Disclosure is via the EU ODR platform (AUTHORITIES.odr) + direct resolution
  // through Livro de Reclamações first. If we later commit to a RAL entity
  // (e.g. CNIACC), fill the fields below and the imprint auto-shows them.
  entityName: "", // e.g., "Centro Nacional de Informação e Arbitragem de Conflitos de Consumo (CNIACC)"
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
  lastUpdated: "2026-06-27",
  effectiveDate: "2026-06-27",
}
