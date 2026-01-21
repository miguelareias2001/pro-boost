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
          <li>Business card generation</li>
          <li>Email signature generation</li>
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

      {/* Section 8: Deletion */}
      <LegalSection title="8. Data Deletion and Return">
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

      {/* Section 9: Contact */}
      <LegalSection title="9. Contact">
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

      {/* Legal Notice */}
      <LegalAlert variant="warning" title="DRAFT - NOT FOR PRODUCTION USE">
        This Data Processing Addendum is a template and must be customized and reviewed by legal counsel
        before use with business customers. The terms should be negotiated based on the specific
        relationship and data processing activities.
      </LegalAlert>
    </LegalPageLayout>
  )
}

export default DPA
