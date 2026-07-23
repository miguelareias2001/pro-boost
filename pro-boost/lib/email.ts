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
import { SITE_URL } from "@/lib/site-url"
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates"

/**
 * Sanitize email headers to prevent CRLF injection attacks.
 * Strips newlines and carriage returns, limits length to 254 chars (RFC 5321).
 */
function sanitizeEmailHeader(value: string): string {
  const noCrlf = value.replace(/[\r\n]/g, "")
  return noCrlf.slice(0, 254)
}

const FROM_NAME = "Pro Boost"
// Zoho's verified sender must match ZOHO_SMTP_USER.
function fromAddress(): string {
  return process.env.ZOHO_SMTP_USER || "no-reply@pro-boost.pt"
}

// Env vars are immutable per deploy, so one cached promise suffices.
let transporterPromise: Promise<Transporter | null> | null = null

export function isEmailConfigured(): boolean {
  return !!(process.env.ZOHO_SMTP_USER && process.env.ZOHO_SMTP_PASS)
}

async function getTransporter(): Promise<Transporter | null> {
  if (!isEmailConfigured()) return null
  if (transporterPromise) return transporterPromise
  transporterPromise = (async () => {
    const nodemailer = await import("nodemailer")
    return nodemailer.createTransport({
      host: "smtp.zoho.eu",
      port: 465,
      secure: true,
      auth: { user: process.env.ZOHO_SMTP_USER!, pass: process.env.ZOHO_SMTP_PASS },
    })
  })()
  // A transient import/createTransport failure must not poison the cache for the
  // life of the instance — clear it so the next send retries fresh.
  transporterPromise.catch(() => {
    transporterPromise = null
  })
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
  if (!isEmailConfigured()) {
    logInfo("[email]", "Email not sent — Zoho SMTP not configured", { to: input.to, subject: input.subject })
    return false
  }
  const t = await getTransporter()
  if (!t) return false
  try {
    await t.sendMail({
      from: `${FROM_NAME} <${fromAddress()}>`,
      to: sanitizeEmailHeader(input.to),
      subject: sanitizeEmailHeader(input.subject),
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

// --- Branded HTML shell ---------------------------------------------------
//
// Transactional email must survive Outlook/Gmail/Apple Mail, so everything is
// table-based with inline styles (no <style> blocks, no external CSS/fonts,
// no gradients — Outlook drops them). Light-locked via color-scheme meta; the
// card stays legible even where a client force-inverts.

const EMAIL_FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const BRAND = {
  blue: "#2563eb",
  purple: "#7c3aed",
  ink: "#0f172a",
  body: "#334155",
  muted: "#64748b",
  page: "#f1f5f9",
  card: "#ffffff",
  border: "#e2e8f0",
}

/** A brand-consistent paragraph for use inside email bodies. */
function p(html: string, opts?: { muted?: boolean; small?: boolean }): string {
  const color = opts?.muted ? BRAND.muted : BRAND.body
  const size = opts?.small ? "13px" : "15px"
  return `<p style="margin:0 0 14px;font-size:${size};line-height:1.6;color:${color};">${html}</p>`
}

/** Bulletproof (table-based) CTA button. */
function emailButton(href: string, label: string): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0;">
  <tr><td align="center" bgcolor="${BRAND.blue}" style="border-radius:10px;">
    <a href="${href}" target="_blank" style="display:inline-block;padding:13px 30px;font-family:${EMAIL_FONT};font-size:15px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:10px;">${label}</a>
  </td></tr></table>`
}

/** Wrap body markup in the branded shell (wordmark header + card + footer). */
function emailShell(opts: { heading: string; bodyHtml: string; preview?: string }): string {
  const preheader = opts.preview
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${opts.preview}</div>`
    : ""
  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="color-scheme" content="light"/>
<meta name="supported-color-schemes" content="light"/>
<title>${opts.heading}</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.page};-webkit-text-size-adjust:100%;">
${preheader}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.page};padding:32px 12px;">
  <tr><td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
      <tr><td style="padding:0 6px 20px;font-family:${EMAIL_FONT};font-size:22px;font-weight:800;letter-spacing:-0.02em;">
        <span style="color:${BRAND.ink};">Pro </span><span style="color:${BRAND.purple};">Boost</span>
      </td></tr>
      <tr><td style="background:${BRAND.card};border:1px solid ${BRAND.border};border-radius:16px;padding:32px;">
        <h1 style="margin:0 0 18px;font-family:${EMAIL_FONT};font-size:20px;line-height:1.3;font-weight:700;color:${BRAND.ink};">${opts.heading}</h1>
        ${opts.bodyHtml}
      </td></tr>
      <tr><td style="padding:20px 6px 0;font-family:${EMAIL_FONT};font-size:12px;line-height:1.6;color:${BRAND.muted};">
        Pro Boost — AI resume optimization · <a href="${SITE_URL}" target="_blank" style="color:${BRAND.muted};text-decoration:underline;">pro-boost.pt</a><br/>
        You're receiving this because you used Pro Boost with this email address.
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`
}

// --- Templated transactional emails --------------------------------------

export interface CreditsDeliveredInput {
  email: string
  creditsTotal: number
  packId: string
}

/** Sent on payment_intent.succeeded after the credit token is minted. */
export async function sendCreditsDeliveredEmail(input: CreditsDeliveredInput): Promise<boolean> {
  const evaluateUrl = `${SITE_URL}/evaluate`
  const plural = input.creditsTotal !== 1
  const text = `Hi,

Your payment is confirmed and ${input.creditsTotal} credit${plural ? "s" : ""} ${plural ? "have" : "has"} been added to your Pro Boost account.

What's next: evaluate your resume and generate an improved version.
${evaluateUrl}

How to use your credits:
- 1 credit = 1 full cycle (AI evaluation across ${CRITERIA_COUNT} criteria + an improved resume).
- Your credits are tied to this email. If you lose your session, recover them at ${SITE_URL}/pricing ("Already purchased? Recover your credits").

Need an invoice for reimbursement? Reply to this email with your name and (if applicable) company
and tax/VAT number. We'll issue a PDF invoice showing the Art. 53 CIVA VAT-exempt basis (Portuguese
small-business exemption — no VAT is charged).

Thank you,
The Pro Boost team
${SITE_URL}`

  const html = emailShell({
    heading: `You're all set — ${input.creditsTotal} credit${plural ? "s" : ""} added`,
    preview: `${input.creditsTotal} Pro Boost credit${plural ? "s" : ""} ${plural ? "are" : "is"} ready to use.`,
    bodyHtml: `${p("Your payment is confirmed and " +
      `<strong style="color:${BRAND.ink};">${input.creditsTotal} credit${plural ? "s" : ""}</strong> ` +
      `${plural ? "have" : "has"} been added to your Pro Boost account.`)}
${p("<strong>What's next?</strong> Evaluate your resume and generate an improved version.")}
${emailButton(evaluateUrl, "Evaluate my resume")}
${p("<strong>How your credits work</strong>")}
<ul style="margin:0 0 14px;padding-left:20px;font-family:${EMAIL_FONT};font-size:15px;line-height:1.6;color:${BRAND.body};">
  <li style="margin-bottom:6px;">1 credit = 1 full cycle (AI evaluation across ${CRITERIA_COUNT} criteria + an improved resume).</li>
  <li>Credits are tied to this email. Lost your session? Recover them from the pricing page — "Already purchased? Recover your credits".</li>
</ul>
${p(`<strong>Need an invoice for reimbursement?</strong> Reply to this email with your name and (if applicable) company and tax/VAT number. We'll issue a PDF invoice noting the Art. 53 CIVA VAT-exempt basis (no VAT is charged).`, { small: true, muted: true })}`,
  })

  return sendEmail({
    to: input.email,
    subject: `Your ${input.creditsTotal} Pro Boost credit${plural ? "s" : ""} ${plural ? "are" : "is"} ready`,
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
  const checkoutUrl = `${SITE_URL}/pricing`
  const text = `Hi,

You started a Pro Boost credit purchase but didn't finish — your resume is one step away from a full AI evaluation.

Resume your purchase:
${checkoutUrl}

If something went wrong with payment, just try again — you won't be charged twice. If you have any questions, reply to this email.

The Pro Boost team
${SITE_URL}`

  const html = emailShell({
    heading: "Your resume is one step away",
    preview: "Finish your Pro Boost purchase — you won't be charged twice.",
    bodyHtml: `${p("You started a Pro Boost credit purchase but didn't finish — you're one step away from a full AI evaluation of your resume.")}
${emailButton(checkoutUrl, "Finish my purchase")}
${p("If something went wrong with payment, just try again — you won't be charged twice. Any questions? Reply to this email.", { muted: true, small: true })}`,
  })

  return sendEmail({
    to: input.email,
    subject: "Finish your Pro Boost purchase",
    text,
    html,
  })
}

export interface RecoveryOtpInput {
  email: string
  code: string
}

/** One-time code for email-only credit recovery (proves control of the inbox). */
export async function sendRecoveryOtpEmail(input: RecoveryOtpInput): Promise<boolean> {
  const text = `Hi,

Your Pro Boost credit-recovery code is ${input.code}. It expires in 10 minutes.

Enter it where you requested recovery to restore your credits. If you didn't ask for this, you can ignore this email — no credits have been changed.

The Pro Boost team
${SITE_URL}`

  const codeBox = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0;">
  <tr><td align="center" style="background:#f8fafc;border:1px solid ${BRAND.border};border-radius:12px;padding:18px 28px;font-family:'SFMono-Regular',ui-monospace,Menlo,Consolas,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:${BRAND.blue};">${input.code}</td></tr>
</table>`

  const html = emailShell({
    heading: "Your recovery code",
    preview: `${input.code} is your Pro Boost recovery code (expires in 10 minutes).`,
    bodyHtml: `${p("Use this code to restore your Pro Boost credits. It expires in <strong>10 minutes</strong>.")}
${codeBox}
${p("Didn't request this? You can safely ignore this email — no credits have been changed.", { muted: true, small: true })}`,
  })

  return sendEmail({
    to: input.email,
    subject: "Your Pro Boost recovery code",
    text,
    html,
  })
}
