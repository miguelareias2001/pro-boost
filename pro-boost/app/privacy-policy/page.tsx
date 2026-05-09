import { NextPage } from "next";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { LegalSection } from "@/components/legal/LegalSection";
import { LegalAlert } from "@/components/legal/LegalAlert";
import { COMPANY, CONTACT, BUSINESS, AUTHORITIES, LEGAL_DATES } from "@/lib/legal-constants";
import { LanguageToggle } from "@/components/legal/language-toggle";

const PrivacyPolicyPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      description="How we collect, use, and protect your information"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
	    <LanguageToggle currentLocale="en" enHref="/privacy-policy" ptHref="/pt/politica-de-privacidade" className="mb-6" />
      {/* Section 1: Introduction */}
      <LegalSection title="1. Introduction">
        <p>
          Pro Boost ("we", "our", or "us") is committed to protecting your privacy.
          This Privacy Policy explains how we collect, use, disclose, and safeguard your information
          when you use our AI-powered document generation service.
        </p>
        <p className="text-muted-foreground">
          Please read this policy carefully. If you do not agree with the terms of this privacy policy,
          please do not access the service.
        </p>
      </LegalSection>

      {/* Section 2: Data Controller */}
      <LegalSection title="2. Data Controller">
        <p>
          <strong>Service Provider:</strong> {COMPANY.fullName}<br/>
          <strong>Email:</strong>{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a><br/>
          <strong>NIF:</strong> {COMPANY.nif}<br/>
          <strong>Address:</strong> {CONTACT.address.street}, {CONTACT.address.postalCode} {CONTACT.address.city}, {CONTACT.address.country}
        </p>
        <p className="text-muted-foreground">
          For data protection inquiries, contact us at the email above with the subject line "Data Protection Request".
        </p>
      </LegalSection>

      {/* Section 3: Data We Collect */}
      <LegalSection title="3. Data We Collect">
        <p className="font-semibold mb-2">3.1 Information You Provide</p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Personal details:</strong> Name, email address, phone number (optional)</li>
          <li><strong>Professional information:</strong> Job title, company, work experience, education, skills</li>
          <li><strong>Document content:</strong> Resume text and information</li>
          <li><strong>Payment information:</strong> Payment processed securely through Stripe (we never see your card details)</li>
        </ul>

        <p className="font-semibold mb-2 mt-4">3.2 Automatically Collected Information</p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Device information:</strong> Browser type, operating system, device type</li>
          <li><strong>Usage data:</strong> Pages visited, features used, time spent (for service improvement)</li>
          <li><strong>Technical data:</strong> IP address (anonymized when possible), browser identifiers</li>
        </ul>

        <LegalAlert variant="success" title="No Behavioral Tracking">
          We do not use Google Analytics, Facebook Pixel, or similar tracking services.
          We do not track your behavior across websites for advertising purposes.
        </LegalAlert>
      </LegalSection>

      {/* Section 4: How We Use Your Data */}
      <LegalSection title="4. How We Use Your Data">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left p-2 font-semibold">Purpose</th>
              <th className="text-left p-2 font-semibold">Legal Basis (GDPR)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="p-2">Generate AI-powered resume evaluations and optimized resumes</td>
              <td className="p-2">Art. 6(1)(b) Contract performance</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">Process payments via Stripe</td>
              <td className="p-2">Art. 6(1)(b) Contract performance</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">Improve service quality and fix technical issues</td>
              <td className="p-2">Art. 6(1)(f) Legitimate interest</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">Respond to inquiries and provide support</td>
              <td className="p-2">Art. 6(1)(f) Legitimate interest</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">Comply with legal obligations (tax, accounting)</td>
              <td className="p-2">Art. 6(1)(c) Legal obligation</td>
            </tr>
          </tbody>
        </table>
      </LegalSection>

      {/* Section 5: AI Processing */}
      <LegalSection title="5. AI Processing (Together AI)">
        <p>
          Your document content is sent to Together AI's API to generate the requested output.
          We implement the following safeguards:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Data is transmitted securely via HTTPS</li>
          <li>Together AI does not use your data to train their models for your specific request</li>
          <li>Data is retained by Together AI according to their{" "}
            <a href="https://www.together.ai/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
              data usage policy
            </a>
          </li>
        </ul>
        <p className="text-muted-foreground mt-2">
          <strong>Important:</strong> Do not submit sensitive personal data (health, religious beliefs,
          political opinions, criminal records, biometric data) unless absolutely necessary for your document.
        </p>
      </LegalSection>

      {/* Section 6: Data Sharing */}
      <LegalSection title="6. Data Sharing and Third Parties">
        <p className="font-semibold mb-2">6.1 Stripe (Payment Processing)</p>
        <p className="mb-4">
          Payments are processed by Stripe, Inc. Stripe is a{" "}
          <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            PCI DSS compliant
          </a>{" "}
          payment processor. Your card details never touch our servers. Stripe's privacy policy applies
          to payment data.
        </p>

        <p className="font-semibold mb-2">6.2 Together AI (Document Generation)</p>
        <p className="mb-4">
          We use Together AI's API for AI-powered resume evaluation and generation. Your document content is sent
          to Together AI servers for processing. This may involve data transfer outside the EEA.
        </p>

        <p className="font-semibold mb-2">6.3 Hosting Provider</p>
        <p className="mb-4">
          Our website is hosted by {BUSINESS.hostingProvider}, which may have
          access to server logs for technical support purposes.
        </p>

        <p className="font-semibold mb-2">6.4 No Sale of Data</p>
        <p>
          We do not sell, rent, or trade your personal information with third parties for their
          marketing purposes.
        </p>
      </LegalSection>

      {/* Section 7: International Data Transfers */}
      <LegalSection title="7. International Data Transfers">
        <p>
          Some services we use (Together AI) may process data outside the European Economic Area (EEA).
          When data is transferred outside the EEA, we ensure appropriate safeguards are in place,
          including:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Standard Contractual Clauses (SCCs) approved by the European Commission</li>
          <li>Compliance with the GDPR adequacy decisions where applicable</li>
          <li>Contracts with third-party processors requiring GDPR-level data protection</li>
        </ul>
      </LegalSection>

      {/* Section 8: Data Retention */}
      <LegalSection title="8. Data Retention">
        <p className="font-semibold mb-2">8.1 Client-Side Data</p>
        <p className="mb-4">
          Generated documents are downloaded to your device and not stored on our servers unless
          you create an account (coming soon).
        </p>

        <p className="font-semibold mb-2">8.2 Form Data</p>
        <p className="mb-4">
          Form inputs are temporarily stored in your browser's localStorage for convenience during
          your session. This data is not transmitted to our servers.
        </p>

        <p className="font-semibold mb-2">8.3 Payment Records</p>
        <p className="mb-4">
          Payment records are retained by Stripe according to their data retention policy and
          Portuguese tax law (typically 10 years for accounting purposes).
        </p>

        <p className="font-semibold mb-2">8.4 Cookie Consent</p>
        <p>
          Your cookie consent preference is stored for 180 days. See our{" "}
          <a href="/cookies" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Cookie Policy
          </a>{" "}
          for details.
        </p>
      </LegalSection>

      {/* Section 9: GDPR Rights */}
      <LegalSection title="9. Your GDPR Rights">
        <p className="mb-4">
          Under the GDPR, you have the following rights regarding your personal data:
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li><strong>Right of Access (Art. 15):</strong> Request a copy of your personal data</li>
          <li><strong>Right to Rectification (Art. 16):</strong> Correct inaccurate or incomplete data</li>
          <li><strong>Right to Erasure (Art. 17):</strong> Request deletion of your personal data</li>
          <li><strong>Right to Restriction (Art. 18):</strong> Limit how we use your data</li>
          <li><strong>Right to Portability (Art. 20):</strong> Receive your data in a structured format</li>
          <li><strong>Right to Object (Art. 21):</strong> Object to processing based on legitimate interest</li>
          <li><strong>Right to Withdraw Consent:</strong> Withdraw consent at any time (future effect only)</li>
        </ul>

        <p className="font-semibold mb-2">How to Exercise Your Rights</p>
        <p className="mb-4">
          Email us at{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>
          {" "}with the subject line "Data Rights Request". We will respond within 30 days.
        </p>

        <p className="font-semibold mb-2">Right to Lodge a Complaint</p>
        <p>
          You have the right to lodge a complaint with the Portuguese Data Protection Authority (CNPD):{" "}
          <a href={AUTHORITIES.cnpd.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {AUTHORITIES.cnpd.url}
          </a>
        </p>
      </LegalSection>

      {/* Section 10: Cookies */}
      <LegalSection title="10. Cookies and Tracking">
        <p>
          We use only essential cookies required for the site to function. We do not use analytics
          or marketing cookies. For detailed information, see our{" "}
          <a href="/cookies" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Cookie Policy
          </a>.
        </p>
      </LegalSection>

      {/* Section 11: Security */}
      <LegalSection title="11. Security Measures">
        <p className="mb-4">
          We implement appropriate technical and organizational measures to protect your data:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Encryption:</strong> HTTPS/TLS for all data transmission</li>
          <li><strong>Payment security:</strong> Stripe PCI DSS Level 1 certification</li>
          <li><strong>Access controls:</strong> Limited access to user data</li>
          <li><strong>No server storage:</strong> Document content is not permanently stored on our servers</li>
        </ul>
        <p className="text-muted-foreground mt-2">
          Despite our efforts, no method of transmission over the Internet is 100% secure.
        </p>
      </LegalSection>

      {/* Section 12: Children */}
      <LegalSection title="12. Children's Privacy">
        <p>
          Our service is not intended for children under 16 years of age. We do not knowingly
          collect personal information from children under 16. If you are a parent or guardian
          and believe your child has provided us with personal data, please contact us immediately.
        </p>
      </LegalSection>

      {/* Section 13: Changes */}
      <LegalSection title="13. Changes to This Privacy Policy">
        <p className="mb-4">
          We may update this privacy policy from time to time. We will notify you of any material
          changes by:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Posting the new policy on this page with an updated "Last updated" date</li>
          <li>Sending you an email if you have an account with us</li>
        </ul>
        <p className="text-muted-foreground">
          Your continued use of the service after the effective date constitutes acceptance of the updated policy.
        </p>
      </LegalSection>

      {/* Section 14: Contact */}
      <LegalSection title="14. Contact Us">
        <p className="mb-4">
          For questions, concerns, or requests regarding this privacy policy or your personal data:
        </p>
        <p className="mb-4">
          <strong>Email:</strong>{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>
        </p>
        <p>
          <strong>Address:</strong><br/>
          {COMPANY.fullName}<br/>
          {CONTACT.address.street}<br/>
          {CONTACT.address.postalCode} {CONTACT.address.city}
        </p>
      </LegalSection>

      {/* Legal Notice */}
      <LegalAlert variant="warning" title="LEGAL NOTICE">
        This privacy policy is a template and must be reviewed by a qualified lawyer specializing in
        Portuguese and EU data protection law before production launch. Ensure all TODO items are filled
        with your actual information.
      </LegalAlert>
    </LegalPageLayout>
  );
};

export default PrivacyPolicyPage;
