"use client"

import { NextPage } from 'next'
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import { Button } from "@/components/ui/button"
import { Cookie } from "lucide-react"
import { CONTACT, AUTHORITIES, LEGAL_DATES } from "@/lib/legal-constants"

const CookiesPage: NextPage = () => {
  const reopenCookieBanner = () => {
    window.dispatchEvent(new CustomEvent('open-consent-banner'))
  }

  return (
    <LegalPageLayout
      title="Cookie Policy"
      description="How we use cookies and your choices"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      {/* Section 1: What are Cookies */}
      <LegalSection title="1. What Are Cookies?">
        <p>
          Cookies are small text files stored on your device when you visit a website.
          They help provide essential functionality and improve your experience.
        </p>
      </LegalSection>

      {/* Section 2: Cookies We Use */}
      <LegalSection title="2. Cookies We Use">
        <p className="font-semibold mb-2">Essential Cookies (Always Active)</p>
        <p className="mb-4">
          These cookies are necessary for the website to function properly. They cannot be disabled
          because they enable core features such as:
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li><strong>Session management:</strong> Keeping you logged in during your session</li>
          <li><strong>Security:</strong> Maintaining secure connections</li>
          <li><strong>Payment processing:</strong> Stripe cookies for secure checkout</li>
          <li><strong>Preference storage:</strong> Remembering your cookie consent choice</li>
        </ul>

        <p className="font-semibold mb-2">Cookies from Third-Party Services</p>
        <p className="mb-4">
          <strong>Stripe:</strong> When you make a payment, Stripe sets essential cookies to process
          your transaction securely. Stripe is PCI DSS compliant and never stores your card data on
          our servers. See{" "}
          <a href="https://stripe.com/cookies-policy/usa" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Stripe's Cookie Policy
          </a>
          {" "}for details.
        </p>

        <LegalAlert variant="success" title="No Marketing Cookies; Anonymous Analytics Only">
          Pro Boost does not use Google Analytics, Facebook Pixel, or any marketing/advertising
          cookies, and we never track your browsing for advertising. Where analytics are enabled,
          we use a self-hosted, cookie-less tool (Umami) that records only aggregated pageviews and
          sets no cookies — so no consent banner is required under ePrivacy.
        </LegalAlert>
      </LegalSection>

      {/* Section 3: Cookie Details */}
      <LegalSection title="3. Cookie Details">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left p-2 font-semibold">Cookie Name</th>
              <th className="text-left p-2 font-semibold">Purpose</th>
              <th className="text-left p-2 font-semibold">Duration</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="p-2"><code className="text-xs bg-muted px-1 py-0.5 rounded">proBoostConsentV2</code></td>
              <td className="p-2">Stores your cookie consent preference</td>
              <td className="p-2">180 days</td>
            </tr>
            <tr className="border-b">
              <td className="p-2"><code className="text-xs bg-muted px-1 py-0.5 rounded">__stripe</code>, <code className="text-xs bg-muted px-1 py-0.5 rounded">m</code></td>
              <td className="p-2">Stripe payment processing (fraud prevention, session management)</td>
              <td className="p-2">Varies (see Stripe policy)</td>
            </tr>
            <tr className="border-b">
              <td className="p-2"><code className="text-xs bg-muted px-1 py-0.5 rounded">__Host-credit-token</code></td>
              <td className="p-2">Credit-balance JWT (purchase ID, email, credits used/total) — HttpOnly, Secure, SameSite=Strict</td>
              <td className="p-2">90 days</td>
            </tr>
          </tbody>
        </table>
      </LegalSection>

      {/* Section 4: Rights and Choices */}
      <LegalSection title="4. Your Rights and Choices">
        <p className="mb-4">
          <strong>Essential cookies:</strong> These cannot be disabled as they are required for the site to function.
        </p>
        <p className="mb-4">
          <strong>Cookie notice:</strong> When you first visit Pro Boost, you will see a cookie banner
          where you acknowledge our use of essential cookies. You can reopen the notice at any time.
        </p>
        <Button
          onClick={reopenCookieBanner}
          variant="outline"
          className="w-full sm:w-auto"
        >
          <Cookie className="h-4 w-4 mr-2" />
          Reopen Cookie Notice
        </Button>
        <p className="text-muted-foreground text-xs mt-2">
          Click the button above to review the cookie notice.
        </p>
      </LegalSection>

      {/* Section 5: Browser Settings */}
      <LegalSection title="5. Browser Settings">
        <p className="mb-4">
          You can also manage cookies through your browser settings. Note that blocking essential cookies
          may prevent the website from functioning properly, including payment processing.
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li><a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">Chrome</a></li>
          <li><a href="https://support.mozilla.org/en-US/kb/clear-cookies-and-site-data-firefox" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">Firefox</a></li>
          <li><a href="https://support.apple.com/en-us/guide/safari/sfri11471/mac" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">Safari</a></li>
          <li><a href="https://support.microsoft.com/en-us/microsoft-edge/delete-cookies" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">Edge</a></li>
        </ul>
      </LegalSection>

      {/* Section 6: Legal Basis */}
      <LegalSection title="6. Legal Basis">
        <p>
          Under the ePrivacy Directive (Art. 5(3)), essential cookies do not require consent — only
          transparency. The cookie banner is a notice of the essential cookies listed above; your
          acknowledgment is recorded solely to dismiss the banner. Should Pro Boost ever add non-essential
          cookies, prior opt-in consent will be obtained before they are set.
        </p>
      </LegalSection>

      {/* Section 7: Updates */}
      <LegalSection title="7. Updates to This Policy">
        <p>
          We may update this cookie policy from time to time. Significant changes will be notified through
          the cookie banner or by email. Last updated: {LEGAL_DATES.lastUpdated}.
        </p>
      </LegalSection>

      {/* Section 8: Contact */}
      <LegalSection title="8. Contact">
        <p className="mb-4">
          For questions about cookies and privacy, contact us at:{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>
        </p>
        <p className="text-muted-foreground">
          You also have the right to lodge a complaint with the Portuguese Data Protection Authority (CNPD):{" "}
          <a href={AUTHORITIES.cnpd.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">{AUTHORITIES.cnpd.url}</a>
        </p>
      </LegalSection>

      {/* Good-faith notice */}
      <LegalAlert variant="info" title="About this document">
        This document is self-drafted in good faith and reflects current Portuguese and EU consumer,
        data-protection, and AI-regulation guidance (including CNPD, EDPB, and EU AI Office materials).
        It is not legal advice. We update it as the law evolves. If you believe anything is inaccurate,
        contact {CONTACT.email}.
      </LegalAlert>
    </LegalPageLayout>
  )
}

export default CookiesPage
