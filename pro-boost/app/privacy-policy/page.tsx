import { NextPage } from "next";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";
import { LegalSection } from "@/components/legal/LegalSection";
import { LegalAlert } from "@/components/legal/LegalAlert";
import { COMPANY, CONTACT, BUSINESS, AUTHORITIES, LEGAL_DATES } from "@/lib/legal-constants";
import { LanguageToggle } from "@/components/legal/language-toggle";
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates";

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
          <li><strong>Optional profile photo:</strong> If you choose to upload one, it is processed
          solely to embed it in your generated resume. Your explicit consent is captured at upload.
          We do not retain the photo beyond the generated document, do not store it server-side, and
          it never leaves your browser except as part of the single generation request.</li>
          <li><strong>Payment information:</strong> Payment processed securely through Stripe (we never see your card details)</li>
        </ul>

        <p className="font-semibold mb-2 mt-4">3.2 Automatically Collected Information</p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Device information:</strong> Browser type, operating system, device type</li>
          <li><strong>Usage data:</strong> Pages visited, features used, time spent (for service improvement)</li>
          <li><strong>Technical data:</strong> IP address (anonymized when possible), browser identifiers</li>
        </ul>

        <LegalAlert variant="success" title="No Behavioral Tracking">
          We do not use Google Analytics, Facebook Pixel, or similar behavioral/advertising
          tracking services, and we do not track you across other websites. We may use a
          privacy-friendly, self-hosted, cookie-less analytics tool (Umami) that records only
          aggregated pageviews and processes no personal data. See our{" "}
          <a href="/cookies" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Cookie Policy
          </a>{" "}for details.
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
      <LegalSection title="5. AI Processing (LLMBase)">
        <p>
          Your document content is sent to LLMBase's API (LLMBase GmbH, Germany) to generate
          the requested output. LLMBase operates entirely within the EU. We implement the
          following safeguards:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Data is transmitted securely via HTTPS to EU-based servers (Germany, Switzerland, Netherlands, Finland)</li>
          <li>LLMBase does not use your data to train models — zero data retention by default</li>
          <li>Data processing is subject to LLMBase's{" "}
            <a href="https://llmbase.ai/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
              privacy policy
            </a>
          </li>
        </ul>
        <LegalAlert variant="warning" title="Special Category Data (GDPR Art. 9)">
          Resumes can reveal special category data — health, disability, religion, political opinions,
          trade-union membership, or ethnic origin. Pro Boost does not request or rely on such data.
          Please omit it before uploading; it is rarely relevant to employers and is not needed to use
          this service. <strong>Pro Boost acts as controller for all data you submit (Art. 4(7)).</strong>{" "}
          If you include special category data despite this warning, you do so voluntarily and we treat
          your continued submission as explicit consent under Art. 9(2)(a), strictly for the limited
          purpose of generating your resume. Resume content is not kept in a persistent database; it is
          processed in memory and any evaluation cache expires within 24 hours. We do not use special
          category data for any automated decision affecting your legal rights.
        </LegalAlert>
      </LegalSection>
      {/* Section 6: Photo Processing */}
      <LegalSection title="6. Photo Processing">
        <p>
          When you upload a resume PDF containing a photo, our system automatically extracts
          the photo to include it in your generated resume.
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Purpose:</strong> To include your photo in the generated resume document</li>
          <li><strong>Processing:</strong> Photos are extracted automatically from uploaded PDFs</li>
          <li><strong>Retention:</strong> Photos are not stored on our servers after generation</li>
          <li><strong>Legal Basis:</strong> Art. 6(1)(b) GDPR — Contract performance</li>
        </ul>
        <p className="text-muted-foreground mt-2">
          <strong>No Facial Recognition:</strong> We do not perform facial recognition, biometric analysis,
          or any automated profiling based on photos. Photos are used solely for document generation.
        </p>
      </LegalSection>

      {/* Section 7: Automated Decision-Making */}
      <LegalSection title="7. Automated Decision-Making">
        <p className="mb-4">
          Our resume evaluation system makes automated decisions about resume quality based
          on predefined criteria. This section explains how this works and your rights.
        </p>

        <p className="font-semibold mb-2">Nature of Automated Decisions</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Your resume is scored against {CRITERIA_COUNT} objective criteria</li>
          <li>Each criterion receives a score from 0-10</li>
          <li>An overall score (0-100) is calculated using weighted averaging</li>
          <li>The system provides feedback and suggestions for improvement</li>
        </ul>

        <p className="font-semibold mb-2">Criteria and Logic</p>
        <p className="mb-4">
          The evaluation criteria measure resume effectiveness including keyword alignment,
          skills evidence, quantifiable achievements, ATS compatibility, structure and readability,
          achievement-oriented language, relevance, and professional branding.
          For a detailed explanation of each criterion, see our{" "}
          <a href="/resume-scoring" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Resume Scoring Guide
          </a>.
        </p>

        <p className="font-semibold mb-2">Significance and Consequences</p>
        <p className="mb-4">
          The evaluation score provides guidance for improving your resume. It does not determine
          eligibility for employment or guarantee job outcomes. The score is an informational
          tool to help you understand strengths and weaknesses in your resume.
        </p>

        <p className="font-semibold mb-2">GDPR Article 22 — Automated Decision-Making</p>
        <p className="mb-4">
          Article 22 GDPR protects data subjects from decisions based <em>solely</em> on automated
          processing that produce <em>legal effects</em> or <em>similarly significantly affect</em> them.
          Our resume evaluation does not fall within this scope: <strong>the score is advisory only</strong>,
          produces no legal effect, and you remain in full control of whether and how to act on the
          feedback. You — not our system — decide what to do with your resume. However, as a courtesy
          and best practice, we offer a right to human review (see below).
        </p>

        <p className="font-semibold mb-2">Your Right to Human Review</p>
        <p>
          You have the right to request human review of the automated evaluation and to contest
          the results. To request human review, contact us at{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>{" "}
          with the subject line "Human Review Request". We will provide a review within 14 days.
        </p>
        <p className="text-muted-foreground mt-4">
          Related documents: our{" "}
          <a href="/legal/dpia" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Data Protection Impact Assessment (DPIA)
          </a>{" "}
          and{" "}
          <a href="/legal/ai-act" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            AI Act Compliance
          </a>{" "}
          statement.
        </p>
      </LegalSection>


      {/* Section 8: Data Sharing */}
      <LegalSection title="8. Data Sharing and Third Parties">
        <p className="font-semibold mb-2">8.1 Stripe (Payment Processing)</p>
        <p className="mb-4">
          Payments are processed by Stripe, Inc. Stripe is a{" "}
          <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            PCI DSS compliant
          </a>{" "}
          payment processor. Your card details never touch our servers. Stripe participates in the{" "}
          <strong>EU–US Data Privacy Framework</strong> (adequacy decision adopted 10 July 2023) and
          additionally offers 2021 Standard Contractual Clauses (Module 2, controller-to-processor) as a
          supplementary safeguard. Stripe's privacy policy applies to payment data.
        </p>

        <p className="font-semibold mb-2">8.2 LLMBase (Document Generation)</p>
        <p className="mb-4">
          We use LLMBase's API (LLMBase GmbH, Germany) for AI-powered resume evaluation and generation.
          Your document content is processed on servers in Germany, the Netherlands and Finland
          (European Union), and in Switzerland. Switzerland benefits from an EU adequacy decision
          (Commission Implementing Decision (EU) 2023/1795), so transfers there are treated as
          adequately protected. LLMBase does not transfer your content outside these countries for AI
          processing.
        </p>

        <p className="font-semibold mb-2">8.3 Hosting Provider (Railway)</p>
        <p className="mb-4">
          Our application and Redis cache are hosted by Railway (Railway Corp.) in the{" "}
          <strong>EU West region (Amsterdam, Netherlands)</strong>. Personal data such as IP addresses,
          request metadata, and server logs is processed within the EU. Because Railway Corp. is
          US-incorporated, we have executed a Data Processing Agreement with Standard Contractual
          Clauses (SCCs) as an additional safeguard — see Section 9.
        </p>

        <p className="font-semibold mb-2">8.4 No Sale of Data</p>
        <p>
          We do not sell, rent, or trade your personal information with third parties for their
          marketing purposes.
        </p>
      </LegalSection>

      {/* Section 9: International Data Transfers */}
      <LegalSection title="9. International Data Transfers">
        <p>
          AI inference (LLMBase) takes place within the EU, plus Switzerland under the EU adequacy
          decision, and does not transfer your document content outside those countries. Two service
          providers may transfer limited personal data (IP address, payment metadata, server logs)
          outside the EEA:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Railway</strong> (hosting) — data processed in EU West (Amsterdam, Netherlands); Railway Corp. is US-incorporated, protected by SCCs + Railway DPA.</li>
          <li><strong>Stripe</strong> (payments) — processes payment data, including outside the EEA; protected by the EU–US Data Privacy Framework adequacy decision (10 July 2023) and supplementary 2021 SCCs Module 2 (controller-to-processor) + Stripe DPA.</li>
        </ul>
        <p className="mt-2">When data is transferred outside the EEA, we rely on:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>EU adequacy decisions (EU–US Data Privacy Framework for Stripe; Switzerland for LLMBase CH servers)</li>
          <li>Standard Contractual Clauses (2021 SCCs, Decision 2021/914) as supplementary safeguard</li>
          <li>Processor agreements requiring GDPR-equivalent protection</li>
        </ul>
      </LegalSection>

      {/* Section 8: Data Retention */}
      <LegalSection title="10. Data Retention">
        <p className="font-semibold mb-2">10.1 Client-Side Data</p>
        <p className="mb-4">
          Generated documents are downloaded to your device and not stored on our servers unless
          you create an account (coming soon).
        </p>

        <p className="font-semibold mb-2">10.2 Server-Side Cache</p>
        <p className="mb-4">
          Resume evaluation results are cached server-side (Railway Redis, EU West) for up to{" "}
          <strong>24 hours</strong> using a pseudonymous hash key derived from your resume text and
          target role. This cache avoids charging credits for identical submissions. No name, email,
          or directly identifying data is used as the cache key. All cache entries expire automatically
          after 24 hours. If you submit a data erasure request (GDPR Art. 17), we will treat the 24-hour
          TTL as the effective erasure window — your cached data is guaranteed to be purged within that
          period, which is well within GDPR's "without undue delay" standard.
        </p>

        <p className="font-semibold mb-2">10.3 Form Data</p>
        <p className="mb-4">
          Form inputs are temporarily stored in your browser's localStorage for convenience during
          your session. This data is not transmitted to our servers.
        </p>

        <p className="font-semibold mb-2">10.4 Payment Records</p>
        <p className="mb-4">
          Payment records are retained by Stripe according to their data retention policy and
          Portuguese tax law (typically 10 years for accounting purposes).
        </p>

        <p className="font-semibold mb-2">10.5 Cookie Consent</p>
        <p>
          Your cookie consent preference is stored for 180 days. See our{" "}
          <a href="/cookies" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Cookie Policy
          </a>{" "}
          for details.
        </p>
        <p className="text-muted-foreground mt-4">
          Our full internal register of processing activities and retention periods is maintained as a
          Record of Processing Activities (RoPA, GDPR Art. 30) and is available to the supervisory
          authority on request.
        </p>
      </LegalSection>

      {/* Section 9: GDPR Rights */}
      <LegalSection title="11. Your GDPR Rights">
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
      <LegalSection title="12. Cookies and Tracking">
        <p>
          We use only essential cookies required for the site to function. We do not use marketing
          cookies. Where analytics are enabled, they are privacy-friendly, self-hosted, and
          cookie-less (no consent banner required). For detailed information, see our{" "}
          <a href="/cookies" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Cookie Policy
          </a>.
        </p>
      </LegalSection>

      {/* Section 11: Security */}
      <LegalSection title="13. Security Measures">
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
      <LegalSection title="14. Children's Privacy">
        <p>
          Our service is not intended for children under 16 years of age. We do not knowingly
          collect personal information from children under 16. If you are a parent or guardian
          and believe your child has provided us with personal data, please contact us immediately.
        </p>
      </LegalSection>

      {/* Section 13: Changes */}
      <LegalSection title="15. Changes to This Privacy Policy">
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
      <LegalSection title="16. Contact Us">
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

    </LegalPageLayout>
  );
};

export default PrivacyPolicyPage;
