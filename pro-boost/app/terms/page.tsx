import { NextPage } from 'next'
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import { COMPANY, CONTACT, AUTHORITIES, LEGAL_DATES, PRICING } from "@/lib/legal-constants"
import { LanguageToggle } from "@/components/legal/language-toggle"

const TermsPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Terms of Service"
      description="Legal terms for using Pro Boost services"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      {/* Section 1: Acceptance */}
      <LegalSection title="1. Acceptance of Terms">
        <p>
          By accessing or using Pro Boost ("Service"), you agree to be bound by these Terms of Service ("Terms").
          If you do not agree to these Terms, please do not use the Service.
        </p>
        <p className="text-muted-foreground">
          These Terms constitute a legally binding agreement between you and{" "}
          <strong>{COMPANY.fullName}</strong>, operating as{" "}
          <strong>{COMPANY.brandName}</strong>.
        </p>
      </LegalSection>

      {/* Section 2: Service Description */}
      <LegalSection title="2. Description of Service">
        <p className="mb-4">
          Pro Boost is an AI-powered resume optimization service that creates
 professional documents through:
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Resume evaluation and analysis</li>
          <li>AI-optimized resume generation</li>
        </ul>
        <p>
          The service is provided "as is" and we reserve the right to modify, suspend, or discontinue
          any aspect of the service at any time.
        </p>
      </LegalSection>

      {/* Section 3: User Responsibilities */}
      <LegalSection title="3. User Responsibilities">
        <p className="font-semibold mb-2">3.1 Accurate Information</p>
        <p className="mb-4">
          You agree to provide accurate, complete, and current information when using the Service.
          You are responsible for maintaining the accuracy of any information you provide.
        </p>

        <p className="font-semibold mb-2">3.2 Lawful Use</p>
        <p className="mb-2">You agree to use the Service only for lawful purposes and in accordance with these Terms.</p>
        <p className="mb-4">You must not:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Use the Service to create fraudulent or misleading documents</li>
          <li>Submit content that is illegal, harmful, threatening, abusive, or defamatory</li>
          <li>Violate any applicable laws or regulations</li>
          <li>Infringe on the intellectual property rights of others</li>
          <li>Use the Service to impersonate any person or entity</li>
        </ul>

        <p className="font-semibold mb-2">3.3 Account Security</p>
        <p>
          When account features are implemented, you are responsible for maintaining the confidentiality
          of your account credentials and for all activities that occur under your account.
        </p>
      </LegalSection>

      {/* Section 4: Payment Terms */}
      <LegalSection title="4. Payment Terms">
        <p className="font-semibold mb-2">4.1 Pricing</p>
        <p className="mb-2">
          All prices are displayed in Euros (EUR). {PRICING.vatStatus} 
        </p>
        <p className="mb-4">Current pricing:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Credit packs starting from €2.00 (Trial: 1 credit)</li>
          <li>Starter Pack: €5.99 (3 credits)</li>
          <li>Standard Pack: €17.99 (10 credits)</li>
          <li>Professional Pack: €39.99 (25 credits)</li>
        </ul>
        <p>
          Each credit includes a full resume evaluation plus an improved resume generation.
 See our pricing page for full details.
        </p>
        <p className="font-semibold mb-2">4.2 Payment Processing</p>
        <p className="mb-4">
          Payments are processed securely through Stripe, Inc. By providing payment information, you
          represent that you are authorized to use the payment method and that all information is accurate.
        </p>

        <p className="font-semibold mb-2">4.3 Refund Policy</p>
        <p className="mb-2">
          <strong>Digital Products:</strong> Due to the nature of AI-generated digital documents,
          refunds are generally not available once the document has been generated, except in cases of:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Technical failure on our part preventing document delivery</li>
          <li>Duplicate charges for the same service</li>
          <li>Other exceptional circumstances at our discretion</li>
        </ul>
        <p className="text-muted-foreground mt-2">
          For refund requests, contact us at{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>
        </p>
      </LegalSection>

      {/* Section 5: Intellectual Property */}
      <LegalSection title="5. Intellectual Property">
        <p className="font-semibold mb-2">5.1 Service Ownership</p>
        <p className="mb-4">
          The Service, including all technology, software, designs, and content, is owned by Pro Boost
          and protected by intellectual property laws. You do not acquire any ownership rights in the Service.
        </p>

        <p className="font-semibold mb-2">5.2 Generated Documents</p>
        <p className="mb-2">
          <strong>You retain ownership</strong> of the content you provide to generate documents.
          Once generated, the documents are yours to use for personal or professional purposes.
        </p>
        <p className="text-muted-foreground mb-4">
          <strong>Important:</strong> Generated documents are provided for your use. You are responsible
          for ensuring the accuracy and appropriateness of the content for your intended use.
        </p>

        <p className="font-semibold mb-2">5.3 AI Content</p>
        <p>
          AI-generated content may include elements inspired by training data. We do not warrant that
          generated content is entirely original. You are responsible for reviewing and editing
          generated documents before use.
        </p>
      </LegalSection>

      {/* Section 6: Liability */}
      <LegalSection title="6. Limitation of Liability">
        <p className="mb-4">
          To the maximum extent permitted by applicable law, Pro Boost shall not be liable for:
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Any indirect, incidental, special, or consequential damages</li>
          <li>Loss of profits, data, business opportunities, or reputation</li>
          <li>Accuracy or quality of AI-generated content</li>
          <li>Service interruptions or errors</li>
        </ul>

        <p className="font-semibold mb-2">Disclaimer of Warranties</p>
        <p className="mb-2">
          THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EITHER
          EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY,
          FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.
        </p>
        <p className="text-muted-foreground">
          <strong>Consumer protection:</strong> If you are a consumer, nothing in these Terms excludes
          or limits any liability that may not be excluded or limited under Portuguese or EU consumer
          law — including liability for death or personal injury caused by negligence, fraud, or
          willful misconduct. Any clause found to be unfair or unlawful under applicable consumer law
          (including DL 84/2021 and Directive 93/13/EEC on unfair terms) is unenforceable and will be
          read down to the maximum extent permitted by law.
        </p>
      </LegalSection>

      {/* Section 7: Privacy */}
      <LegalSection title="7. Data Protection and Privacy">
        <p className="mb-4">
          Your use of the Service is also governed by our{" "}
          <a href="/privacy-policy" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Privacy Policy
          </a>, which explains how we collect, use, and protect your personal data.
        </p>
        <p className="mb-4">By using the Service, you consent to the processing of your data as described in the Privacy Policy, including:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Transmission of your document content to LLMBase (EU-hosted, GDPR-compliant) for resume evaluation and generation</li>
          <li>Payment processing by Stripe</li>
          <li>Use of essential cookies for service functionality</li>
        </ul>
      </LegalSection>

      {/* Section 8: Termination */}
      <LegalSection title="8. Termination">
        <p className="font-semibold mb-2">8.1 Termination by You</p>
        <p className="mb-4">
          You may stop using the Service at any time. When account features are implemented, you may
          also request account closure by contacting us.
        </p>

        <p className="font-semibold mb-2">8.2 Termination by Us</p>
        <p className="mb-2">We reserve the right to suspend or terminate your access to the Service if:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>You violate these Terms</li>
          <li>You use the Service for fraudulent or illegal purposes</li>
          <li>Your use poses security risks to the Service</li>
        </ul>

        <p className="font-semibold mb-2">8.3 Effect of Termination</p>
        <p>
          Upon termination, your right to use the Service will immediately cease. We will retain your
          data only as required by law (e.g., accounting records) or as specified in our Privacy Policy.
        </p>
      </LegalSection>

      {/* Section 9: Governing Law */}
      <LegalSection title="9. Governing Law and Dispute Resolution">
        <p className="font-semibold mb-2">9.1 Applicable Law</p>
        <p className="mb-4">
          These Terms are governed by the laws of Portugal. EU regulations may also apply where relevant,
          including consumer protection and data protection laws.
        </p>

        <p className="font-semibold mb-2">9.2 Dispute Resolution</p>
        <p className="mb-4">
          In the event of a dispute, we recommend first contacting us at{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>
          {" "}to resolve the matter amicably.
        </p>

        <p className="font-semibold mb-2">9.3 Jurisdiction</p>
        <p className="mb-4">
          These Terms are governed by the laws of Portugal, and the courts of Portugal have
          jurisdiction over any dispute. However, if you are a consumer, nothing here limits your
          statutory rights: you may always bring proceedings in the courts of the EU member state in
          which you reside, under Regulation (EU) No 1215/2012 (Brussels I Recast), and these Terms do
          not deprive you of the protection afforded by provisions that cannot be derogated from by
          agreement under Directive 2011/83/EU and DL 24/2014.
        </p>

        <p className="font-semibold mb-2">9.4 Online Dispute Resolution</p>
        <p>
          For consumers resident in the EU, the European Commission provides an online dispute
          resolution platform:{" "}
          <a href={AUTHORITIES.odr.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {AUTHORITIES.odr.url}
          </a>
        </p>
      </LegalSection>

      {/* Section 10: General */}
      <LegalSection title="10. General Provisions">
        <p className="font-semibold mb-2">10.1 Entire Agreement</p>
        <p className="mb-4">
          These Terms, together with the Privacy Policy and any other legal notices on the Service,
          constitute the entire agreement between you and Pro Boost.
        </p>

        <p className="font-semibold mb-2">10.2 Waiver</p>
        <p className="mb-4">
          Our failure to enforce any right or provision of these Terms will not be considered a waiver
          of those rights.
        </p>

        <p className="font-semibold mb-2">10.3 Severability</p>
        <p className="mb-4">
          If any provision of these Terms is found to be unenforceable, the remaining provisions
          will remain in full force and effect.
        </p>

        <p className="font-semibold mb-2">10.4 Changes to Terms</p>
        <p>
          We may update these Terms from time to time. We will notify you of material changes by
          posting the updated Terms on this page with an updated "Last updated" date.
          Your continued use after the effective date constitutes acceptance of the updated Terms.
        </p>
      </LegalSection>

      {/* Section 11: Contact */}
      <LegalSection title="11. Contact Information">
        <p className="mb-4">
          For questions about these Terms, or to contact us regarding any matter:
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

export default TermsPage
