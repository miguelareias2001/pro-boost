import { NextPage } from 'next'
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import { FileText } from "lucide-react"
import { COMPANY, CONTACT, BUSINESS, AUTHORITIES, LEGAL_DATES, SUB_PROCESSORS } from "@/lib/legal-constants"

const DPA: NextPage = () => {
  return (
    <LegalPageLayout
      title="Data Processing Addendum"
      description="Data processing terms for business customers (B2B)"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      {/* Intro Notice */}
      <LegalAlert variant="info" title="B2B Document">
        This Data Processing Addendum (DPA) applies when Pro Boost processes personal data
        on behalf of business customers as a Data Processor. For direct-to-consumer services,
        our Privacy Policy governs our data practices.
      </LegalAlert>

      {/* Section 1: Roles */}
      <LegalSection title="1. Roles">
        <p>
          <strong>Customer</strong> = Data Controller (the entity that determines the purposes and means of processing)<br/>
          <strong>{COMPANY.brandName}</strong> = Data Processor (the entity processing personal data on behalf of the Controller)
        </p>
      </LegalSection>

      {/* Section 2: Subject Matter */}
      <LegalSection title="2. Subject Matter">
        <p>
          Generation and evaluation of professional documents using AI tooling, including:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Resume and CV generation</li>
          <li>Resume evaluation services</li>
        </ul>
      </LegalSection>

      {/* Section 3: Categories of Data */}
      <LegalSection title="3. Categories of Data">
        <p className="font-semibold mb-2">Personal Data Processed:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Identification:</strong> Name, email, role, company</li>
          <li><strong>Professional Information:</strong> Resume content (experience, education, skills)</li>
          <li><strong>Payment Metadata:</strong> Processed by Stripe as separate processor</li>
        </ul>
      </LegalSection>

      {/* Section 4: Sub-processors */}
      <LegalSection title="4. Sub-processors">
        <p className="mb-4">
          Pro Boost engages the following sub-processors to provide the services:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          {SUB_PROCESSORS.map((processor, index) => (
            <li key={index}>
              <strong>{processor.name}</strong> - {processor.purpose}
              {processor.privacyPolicy && (
                <>
                  {" "}(<a href={processor.privacyPolicy} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
                    Privacy Policy
                  </a>)
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground text-sm mt-2">
          Pro Boost maintains equivalent liability and ensures all sub-processors comply with GDPR requirements.
        </p>
      </LegalSection>

      {/* Section 5: International Transfers */}
      <LegalSection title="5. International Data Transfers">
        <p className="mb-4">
          Personal data may be transferred outside the European Economic Area (EEA) to sub-processors
          located in the United States and other countries.
        </p>
        <p>
          All international transfers are protected by:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Standard Contractual Clauses (SCCs) approved by the European Commission</li>
          <li>GDPR adequacy decisions where applicable</li>
          <li>Complementary safeguards where required</li>
        </ul>
      </LegalSection>

      {/* Section 6: Data Subject Rights */}
      <LegalSection title="6. Data Subject Rights Assistance">
        <p>
          Pro Boost assists Customer in fulfilling data subject rights requests, including:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Access:</strong> Providing copies of personal data</li>
          <li><strong>Rectification:</strong> Correcting inaccurate data</li>
          <li><strong>Erasure:</strong> Deleting personal data when requested</li>
          <li><strong>Portability:</strong> Providing data in a structured format</li>
          <li><strong>Objection:</strong> Processing limitations based on legitimate interest</li>
        </ul>
        <p className="text-muted-foreground text-sm mt-2">
          For data subject requests, contact:{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>
        </p>
      </LegalSection>

      {/* Section 7: Security */}
      <LegalSection title="7. Security Measures">
        <p className="mb-4">
          Pro Boost implements appropriate technical and organizational measures to protect personal data:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Encryption:</strong> HTTPS/TLS for all data transmission</li>
          <li><strong>Access Control:</strong> Principle of least privilege for data access</li>
          <li><strong>Audits:</strong> Regular review of sub-processor compliance</li>
          <li><strong>Confidentiality:</strong> Staff training and confidentiality agreements</li>
        </ul>
      </LegalSection>

      {/* Section 7.5: Breach Assistance (GDPR Art. 33(2)) */}
      <LegalSection title="8. Personal Data Breach Assistance">
        <p>
          Pro Boost will notify the Customer without undue delay, and in any event within 72 hours of
          becoming aware, of any personal data breach affecting Customer personal data, in accordance
          with GDPR Art. 33(2). This notification will describe the nature of the breach, the likely
          consequences, and the measures taken or proposed.
        </p>
        <p className="text-muted-foreground mt-2">
          Our general breach response process is documented in our{" "}
          <a href="/legal/data-breach" className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            Personal Data Breach Response
          </a>{" "}
          page.
        </p>
      </LegalSection>

      {/* Section 9: Deletion */}
      <LegalSection title="9. Data Deletion and Return">
        <p className="mb-4">
          Upon termination or Customer request, Pro Boost will:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Delete Customer data from active systems within 30 days</li>
          <li>Return or delete backup copies within 90 days</li>
          <li>Maintain data where required by law (e.g., tax records)</li>
        </ul>
        <p className="text-muted-foreground text-sm">
          Customer may request earlier deletion for documented business reasons.
        </p>
      </LegalSection>

      {/* Section 10: Contact */}
      <LegalSection title="10. Contact">
        <p className="mb-4">
          For questions about this DPA or data processing practices:
        </p>
        <p>
          <strong>Email:</strong>{" "}
          <a href={`mailto:${CONTACT.email}`} className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">
            {CONTACT.email}
          </a>
        </p>
      </LegalSection>

      {/* Good-faith notice */}
      <LegalAlert variant="info" title="About this document">
        This document is self-drafted in good faith and reflects current Portuguese and EU
        data-protection guidance (including CNPD and EDPB materials). It is not legal advice. We update
        it as the law evolves. For business-customer (B2B) use, terms are negotiated on a case-by-case
        basis. If you believe anything is inaccurate, contact {CONTACT.email}.
      </LegalAlert>
    </LegalPageLayout>
  )
}

export default DPA
