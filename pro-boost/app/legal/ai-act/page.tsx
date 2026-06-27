import { NextPage } from "next"
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import Link from "next/link"
import {
  AI_ACT,
  COMPANY,
  CONTACT,
  LEGAL_DATES,
} from "@/lib/legal-constants"

const AIActPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="AI Act Compliance"
      description="How Pro Boost approaches the EU Artificial Intelligence Act (Regulation (EU) 2024/1689)"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      {/* Section 1: Overview */}
      <LegalSection title="1. Overview">
        <p>
          Pro Boost uses artificial intelligence to evaluate resume text and generate improved resume
          documents. This page explains our position under the{" "}
          <strong>{AI_ACT.regulation}</strong> (the &quot;AI Act&quot;), which entered into force on{" "}
          {AI_ACT.entryIntoForce} and generally applies from{" "}
          <strong>{AI_ACT.generalApplicationDate}</strong>.
        </p>
        <p className="text-muted-foreground">
          The AI Act classifies AI systems by risk level and imposes obligations accordingly. Our
          classification and the commitments we apply in any case are set out below.
        </p>
      </LegalSection>

      {/* Section 2: Risk classification */}
      <LegalSection title="2. Risk Classification">
        <LegalAlert variant="info" title="Our classification: not a high-risk AI system">
          Pro Boost is intended for use by job applicants (the data subjects themselves) to improve
          their own CVs. We do not classify it as a high-risk AI system under Annex III of the AI Act.
        </LegalAlert>
        <p className="mt-4">{AI_ACT.classification}</p>
        <p className="text-muted-foreground mt-2">
          Annex III point 4 of the AI Act addresses AI systems intended to be used for the{" "}
          <em>recruitment and selection of natural persons</em> — for example, tools used by employers
          to place targeted job advertisements, to filter and analyse job applications, or to evaluate
          candidates. Pro Boost is positioned for the candidate, not the employer, and does not perform
          those employer-side functions.
        </p>
      </LegalSection>

      {/* Section 3: Commitments applied regardless */}
      <LegalSection title="3. Commitments We Apply Regardless">
        <p>
          Although we do not consider Pro Boost to be a high-risk system, we apply the transparency,
          literacy and human-oversight commitments that are good practice (and in some cases
          mandatory) for any AI deployer:
        </p>
        <ul className="list-disc pl-5 space-y-2 mt-2">
          <li>
            <strong>Transparency (Art. 50).</strong> {AI_ACT.art50Statement}
          </li>
          <li>
            <strong>AI literacy (Art. 4, applied since {AI_ACT.literacyAndProhibitionsDate}).</strong>{" "}
            {AI_ACT.art4Statement}
          </li>
          <li>
            <strong>Human oversight.</strong> You may request human review of any automated result by
            contacting{" "}
            <a
              href={`mailto:${AI_ACT.humanOversightContact}`}
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              {AI_ACT.humanOversightContact}
            </a>
            . We respond within {AI_ACT.humanReviewResponseDays} days.
          </li>
          <li>
            <strong>Data protection.</strong> Automated processing is governed by our{" "}
            <Link
              href="/privacy-policy"
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Privacy Policy
            </Link>{" "}
            and assessed in our{" "}
            <Link
              href="/legal/dpia"
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Data Protection Impact Assessment (DPIA)
            </Link>
            .
          </li>
        </ul>
      </LegalSection>

      {/* Section 4: Key dates */}
      <LegalSection title="4. Key AI Act Dates">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left p-2 font-semibold">Date</th>
              <th className="text-left p-2 font-semibold">Milestone</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="p-2">{AI_ACT.entryIntoForce}</td>
              <td className="p-2">AI Act enters into force</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">{AI_ACT.literacyAndProhibitionsDate}</td>
              <td className="p-2">Art. 4 (AI literacy) and Art. 5 (prohibited practices) apply</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">{AI_ACT.generalApplicationDate}</td>
              <td className="p-2">General application of the AI Act, including Art. 50 transparency</td>
            </tr>
          </tbody>
        </table>
      </LegalSection>

      {/* Section 5: Re-evaluation */}
      <LegalSection title="5. Re-evaluation">
        <p>
          We will revisit this classification if Pro Boost&apos;s intended use changes — for example,
          if it is offered to employers or recruiters to screen or rank candidates. If Pro Boost were
          ever classified as a high-risk AI system, the full set of AI Act high-risk obligations
          (risk-management system, logging, technical documentation, human oversight, conformity
          assessment) would apply.
        </p>
      </LegalSection>

      {/* Section 6: Contact */}
      <LegalSection title="6. Contact">
        <p>
          For questions about this AI Act assessment or to request human review of an AI output, email{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>
          .
        </p>
        <p className="text-muted-foreground mt-2">
          {COMPANY.brandName} · {COMPANY.fullName} · NIF {COMPANY.nif}
        </p>
      </LegalSection>

      <LegalAlert variant="info" title="About this document">
        This AI Act assessment is self-drafted in good faith and reflects current EU AI Office and EDPB
        guidance. It is not legal advice. We update it as the law evolves. If you believe anything is
        inaccurate, contact {CONTACT.email}.
      </LegalAlert>
    </LegalPageLayout>
  )
}

export default AIActPage
