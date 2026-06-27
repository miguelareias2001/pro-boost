import { NextPage } from "next"
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import Link from "next/link"
import { BREACH, CONTACT, LEGAL_DATES, AUTHORITIES } from "@/lib/legal-constants"

const DataBreachPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Personal Data Breach Response"
      description="How Pro Boost detects, assesses and notifies personal data breaches (GDPR Art. 33 / 34 + Lei 58/2019)"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      <LegalAlert variant="info" title="Who this is for">
        This page doubles as our internal runbook and a public commitment. It explains the steps we
        take and the deadlines we meet if a personal data breach occurs.
      </LegalAlert>

      {/* 1. Definition */}
      <LegalSection title="1. What is a Personal Data Breach">
        <p>
          A personal data breach is a breach of security leading to the accidental or unlawful
          destruction, loss, alteration, unauthorised disclosure of, or access to, personal data. This
          includes lost devices, mis-sent emails, malware, misconfigured access controls, or exposure
          of logs containing personal data.
        </p>
      </LegalSection>

      {/* 2. Deadlines */}
      <LegalSection title="2. Notification Deadlines">
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Within {BREACH.cnpdNotificationDeadlineHours} hours</strong> of becoming aware of a
            breach likely to result in a risk to data subjects, notify the supervisory authority
            ({AUTHORITIES.cnpd.name}) under GDPR Art. 33.
          </li>
          <li>
            <strong>Without undue delay</strong>, communicate to affected data subjects when the breach
            is likely to result in a <em>high</em> risk, under GDPR Art. 34.
          </li>
          <li>
            Document <strong>all</strong> breaches — including those not notified — per Art. 33(5).
          </li>
        </ul>
      </LegalSection>

      {/* 3. Severity */}
      <LegalSection title="3. Severity Matrix">
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Low:</strong> {BREACH.severityLevels.low}</li>
          <li><strong>Medium:</strong> {BREACH.severityLevels.medium}</li>
          <li><strong>High:</strong> {BREACH.severityLevels.high}</li>
        </ul>
      </LegalSection>

      {/* 4. Runbook */}
      <LegalSection title="4. Response Runbook">
        <ol className="list-decimal pl-5 space-y-2">
          {BREACH.runbookSteps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </LegalSection>

      {/* 5. Internal logging */}
      <LegalSection title="5. Internal Logging">
        <p>
          Every suspected or confirmed breach is recorded via{" "}
          <code className="bg-muted px-1 py-0.5 rounded text-xs">logBreachIncident()</code> in our audit
          log (<code className="bg-muted px-1 py-0.5 rounded text-xs">lib/breach.ts</code>), capturing
          the description, data categories, number of affected subjects, severity, and containment
          status. This durable record satisfies the Art. 33(5) documentation obligation.
        </p>
      </LegalSection>

      {/* 6. Contact */}
      <LegalSection title="6. Reporting a Breach or Concern">
        <p>
          If you believe a personal data breach has occurred, or you have a security concern, contact
          us immediately at{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>{" "}
          with the subject line &quot;URGENT — Data Security&quot;.
        </p>
        <p className="text-muted-foreground mt-2">
          You may also complain directly to the{" "}
          <a
            href={AUTHORITIES.cnpd.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {AUTHORITIES.cnpd.name}
          </a>
          . See also our{" "}
          <Link
            href="/privacy-policy"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPageLayout>
  )
}

export default DataBreachPage
