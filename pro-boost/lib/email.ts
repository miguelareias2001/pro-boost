/**
 * Transactional email via Zoho Mail SMTP (founder's own credentials — €0).
 *
 * Uses nodemailer with a lazily-created, cached transporter. When
 * ZOHO_SMTP_USER / ZOHO_SMTP_PASS are absent (dev, or before the founder wires
 * them), every send no-ops and returns false — so the app never breaks on a
 * missing email config.
 *
 * Emails are strictly factual (GDPR Art. 6(1)(b) legitimate interest —
 * performance of the purchase contract). No marketing, no tracking pixels.
 */
import type { Transporter } from "nodemailer"
import { logInfo, logWarn, logError } from "@/lib/logger"

const APP_URL = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://pro-boost.app"
const FROM_NAME = "Pro Boost"
// Zoho's verified sender must match ZOHO_SMTP_USER.
function fromAddress(): string {
  return process.env.ZOHO_SMTP_USER || "no-reply@pro-boost.app"
}

// Cached transporter + the user it was built for. Lazily created via dynamic
// import so dev environments without nodemailer configured pay no cost.
let transporter: Transporter | null = null
let transporterFor: string | null = null
let transporterPromise: Promise<Transporter | null> | null = null

function isConfigured(): boolean {
  return !!(process.env.ZOHO_SMTP_USER && process.env.ZOHO_SMTP_PASS)
}

async function getTransporter(): Promise<Transporter | null> {
  if (!isConfigured()) return null
  const user = process.env.ZOHO_SMTP_USER!
  // Recreate if the env changed (rare, but cheap to guard).
  if (transporter && transporterFor === user) return transporter
  if (transporterPromise && transporterFor === user) return transporterPromise
  transporterFor = user
  transporterPromise = (async () => {
    const nodemailer = await import("nodemailer")
    transporter = nodemailer.createTransport({
      host: "smtp.zoho.eu",
      port: 465,
      secure: true,
      auth: { user, pass: process.env.ZOHO_SMTP_PASS },
    })
    return transporter
  })()
  return transporterPromise
}

export interface SendEmailInput {
  to: string
  subject: string
  text: string
  /** optional HTML body (sanitized by caller — we only send simple factual markup) */
  html?: string
}

/**
 * Send a transactional email. Returns true on success, false if unconfigured or
 * failed (failures are logged but never thrown — email is best-effort).
 */
export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  if (!isConfigured()) {
    logInfo("[email]", "Email not sent — Zoho SMTP not configured", { to: input.to, subject: input.subject })
    return false
  }
  const t = await getTransporter()
  if (!t) return false
  try {
    await t.sendMail({
      from: `${FROM_NAME} <${fromAddress()}>`,
      to: input.to,
      subject: input.subject,
      text: input.text,
      ...(input.html ? { html: input.html } : {}),
    })
    logInfo("[email]", "Email sent", { to: input.to, subject: input.subject })
    return true
  } catch (err) {
    logError("[email]", `Failed to send "${input.subject}" to ${input.to}`, err)
    return false
  }
}

// --- Templated transactional emails --------------------------------------

export interface CreditsDeliveredInput {
  email: string
  creditsTotal: number
  packId: string
}

/** Sent on payment_intent.succeeded after the credit token is minted. */
export async function sendCreditsDeliveredEmail(input: CreditsDeliveredInput): Promise<boolean> {
  const evaluateUrl = `${APP_URL}/evaluate`
  const text = `Hi,

Your payment is confirmed and ${input.creditsTotal} credit${input.creditsTotal !== 1 ? "s" : ""} ${input.creditsTotal !== 1 ? "have" : "has"} been added to your Pro Boost account.

What's next: evaluate your resume and generate an improved version.
${evaluateUrl}

How to use your credits:
- 1 credit = 1 full cycle (AI evaluation across 12 criteria + an improved resume).
- Your credits are tied to this email. If you lose your session, recover them at ${APP_URL}/pricing ("Already purchased? Recover your credits").

Need an invoice for reimbursement? Reply to this email with your name and (if applicable) company
and tax/VAT number. We'll issue a PDF invoice showing the Art. 53 CIVA VAT-exempt basis (Portuguese
small-business exemption — no VAT is charged).

Thank you,
The Pro Boost team
${APP_URL}`

  const html = `<p>Hi,</p>
<p>Your payment is confirmed and <strong>${input.creditsTotal} credit${input.creditsTotal !== 1 ? "s" : ""}</strong> ${input.creditsTotal !== 1 ? "have" : "has"} been added to your Pro Boost account.</p>
<p><strong>What's next:</strong> evaluate your resume and generate an improved version.</p>
<p><a href="${evaluateUrl}">${evaluateUrl}</a></p>
<p>How to use your credits:</p>
<ul>
  <li>1 credit = 1 full cycle (AI evaluation across 12 criteria + an improved resume).</li>
  <li>Your credits are tied to this email. If you lose your session, recover them at ${APP_URL}/pricing ("Already purchased? Recover your credits").</li>
</ul>
<p><strong>Need an invoice for reimbursement?</strong> Reply to this email with your name and (if applicable) company and tax/VAT number. We'll issue a PDF invoice noting the Art. 53 CIVA VAT-exempt basis (no VAT is charged).</p>
<p>Thank you,<br/>The Pro Boost team<br/>${APP_URL}</p>`

  return sendEmail({
    to: input.email,
    subject: `Your ${input.creditsTotal} Pro Boost credit${input.creditsTotal !== 1 ? "s" : ""} ${input.creditsTotal !== 1 ? "are" : "is"} ready`,
    text,
    html,
  })
}

export interface WinbackInput {
  email: string
  paymentIntentId: string
}

/** Abandoned-cart win-back, sent ~2h after a PaymentIntent was created but not paid. */
export async function sendAbandonedCartWinback(input: WinbackInput): Promise<boolean> {
  const checkoutUrl = `${APP_URL}/pricing`
  const text = `Hi,

You started a Pro Boost credit purchase but didn't finish — your resume is one step away from a full AI evaluation.

Resume your purchase:
${checkoutUrl}

If something went wrong with payment, just try again — you won't be charged twice. If you have any questions, reply to this email.

The Pro Boost team
${APP_URL}`

  const html = `<p>Hi,</p>
<p>You started a Pro Boost credit purchase but didn't finish — your resume is one step away from a full AI evaluation.</p>
<p><strong>Resume your purchase:</strong></p>
<p><a href="${checkoutUrl}">${checkoutUrl}</a></p>
<p>If something went wrong with payment, just try again — you won't be charged twice. If you have any questions, reply to this email.</p>
<p>The Pro Boost team<br/>${APP_URL}</p>`

  return sendEmail({
    to: input.email,
    subject: "Finish your Pro Boost purchase",
    text,
    html,
  })
}
