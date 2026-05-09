import { NextPage } from "next"
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import { COMPANY, AUTHORITIES, LEGAL_DATES, GDPR } from "@/lib/legal-constants"
import { DataRightsForm } from "@/components/legal/data-rights-form"

const DataRightsPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="GDPR Data Rights"
      description="Understand and exercise your data protection rights under the GDPR"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      {/* Section 1: Your Data Protection Rights */}
      <LegalSection title="1. Your Data Protection Rights">
        <p>
          Under the General Data Protection Regulation (GDPR) — Regulation (EU) 2016/679 — you have
          several fundamental rights regarding the personal data that organisations hold about you.
          These rights are designed to give you control over your data and ensure transparency in
          how it is processed.
        </p>
        <p className="text-muted-foreground mt-2">
          As a data controller, {COMPANY.fullName} (operating as Pro Boost) is committed to upholding
          these rights and responding to your requests promptly and in accordance with the law.
        </p>
      </LegalSection>

      {/* Section 2: Your Rights */}
      <LegalSection title="2. Your Rights">
        <p className="mb-4">
          The following rights are guaranteed to you under the GDPR:
        </p>
        {GDPR.rights.map((right) => (
          <div key={right.article} className="mb-4">
            <p className="font-semibold mb-1">
              Article {right.article} — {right.name}
            </p>
            <p>{right.description}</p>
          </div>
        ))}
        <LegalAlert variant="info" title="No Fee Required">
          Exercising any of these rights is free of charge. We will not charge you for processing
          your request, except in cases of manifestly unfounded or excessive requests, as permitted
          by Article 12(5) GDPR.
        </LegalAlert>
      </LegalSection>

      {/* Section 3: How to Exercise Your Rights */}
      <LegalSection title="3. How to Exercise Your Rights">
        <p className="mb-4">
          You can exercise your data protection rights in two ways:
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>
            <strong>Use the form below</strong> — Fill out the Data Rights Request Form on this page
            and submit it directly.
          </li>
          <li>
            <strong>Send us an email</strong> — Write to{" "}
            <a
              href={`mailto:${GDPR.contactEmail}`}
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              {GDPR.contactEmail}
            </a>{" "}
            with the subject line &quot;Data Rights Request&quot;, specifying which right(s) you wish to
            exercise.
          </li>
        </ul>
        <p className="mb-2">
          <strong>Response time:</strong> We will acknowledge your request within 5 business days and
          respond substantively within <strong>{GDPR.responseTimeDays} days</strong>, as required by
          Article 12(3) GDPR. In complex cases, this period may be extended by a further 2 months,
          in which case we will inform you of the reasons for the delay.
        </p>
        <p className="text-muted-foreground">
          To verify your identity, we may ask for additional information. This is to ensure we do
          not disclose your personal data to an unauthorised person.
        </p>
      </LegalSection>

      {/* Section 4: Data Rights Request Form */}
      <LegalSection title="4. Data Rights Request Form">
        <p className="mb-4">
          Use the form below to submit a data rights request. All fields are required unless
          marked as optional.
        </p>
        <DataRightsForm />
      </LegalSection>

      {/* Section 5: Supervisory Authority */}
      <LegalSection title="5. Supervisory Authority">
        <p className="mb-4">
          If you believe that the processing of your personal data infringes the GDPR, you have the
          right to lodge a complaint with a supervisory authority in the EU Member State of your
          habitual residence, place of work, or place of the alleged infringement.
        </p>
        <p className="mb-4">
          In Portugal, the competent supervisory authority is:
        </p>
        <p className="mb-4">
          <strong>{AUTHORITIES.cnpd.name}</strong><br />
          <a
            href={AUTHORITIES.cnpd.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {AUTHORITIES.cnpd.url}
          </a>
        </p>
        <p>
          You may contact the CNPD directly regardless of whether you have first exercised your
          rights through us. However, we encourage you to contact us first so we have the opportunity
          to address your concerns.
        </p>
      </LegalSection>
    </LegalPageLayout>
  )
}

export default DataRightsPage
