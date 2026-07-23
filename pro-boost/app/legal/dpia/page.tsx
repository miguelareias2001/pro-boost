import { NextPage } from "next"
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import Link from "next/link"
import {
  COMPANY,
  CONTACT,
  LEGAL_DATES,
  SUB_PROCESSORS,
} from "@/lib/legal-constants"
import { CRITERIA_COUNT } from "@/lib/workflow/shared-templates"

const DPIAPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Data Protection Impact Assessment (DPIA)"
      description="Assessment of the data-protection impact of Pro Boost's resume evaluation and generation service (GDPR Art. 35)"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      <LegalAlert variant="info" title="Reference document">
        This is a summary of our Data Protection Impact Assessment carried out under Article 35 of the
        GDPR. The full internal record is retained by {COMPANY.brandName} and available to the CNPD on
        request.
      </LegalAlert>

      {/* 1. Processing description */}
      <LegalSection title="1. Description of the Processing">
        <p>
          Pro Boost is an AI-powered service that (a) evaluates resume text against {CRITERIA_COUNT} criteria and
          returns a scored report, and (b) generates an improved resume document. Users submit a resume
          (as text or PDF) and targeting information (target role, job description,
          seniority). Processing is carried out by {COMPANY.fullName} (controller).
        </p>
        <ul className="list-disc pl-5 space-y-1 mt-2">
          <li><strong>Categories of data subjects:</strong> Registered/paying users (adults ≥16).</li>
          <li>
            <strong>Categories of personal data:</strong> Name, email, phone (optional), professional
            information (experience, education, skills), full resume text, IP
            address.
          </li>
          <li>
            <strong>Purpose:</strong> Resume evaluation, improvement and generation for the user&apos;s
            own benefit (contract performance, Art. 6(1)(b)).
          </li>
        </ul>
      </LegalSection>

      {/* 2. Necessity & proportionality */}
      <LegalSection title="2. Necessity and Proportionality">
        <p>
          The processing is necessary to deliver the service the user has paid for: evaluating and
          improving their resume. We minimise what is processed:
        </p>
        <ul className="list-disc pl-5 space-y-1 mt-2">
          <li>Resume text and results are not persisted server-side; the evaluation result is returned to the user&apos;s browser.</li>
          <li>The evaluation cache stores only a hash of the input (SHA-256), never the resume text itself.</li>
          <li>Photographs are not collected or processed; generated resumes are photo-free by design.</li>
          <li>Payment data is handled by Stripe; we never receive card details.</li>
        </ul>
      </LegalSection>

      {/* 3. Risks */}
      <LegalSection title="3. Risks to Rights and Freedoms">
        <table className="min-w-full border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left p-2 font-semibold">Risk</th>
              <th className="text-left p-2 font-semibold">Description</th>
              <th className="text-left p-2 font-semibold">Inherent level</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="p-2">Automated evaluation</td>
              <td className="p-2">Scoring may feel like an automated decision affecting the user (GDPR Art. 22).</td>
              <td className="p-2">Medium</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">Photo processing</td>
              <td className="p-2">Photographs can reveal special-category data (e.g. ethnicity, health). Risk eliminated: photos are not collected or processed; generated resumes are photo-free by design.</td>
              <td className="p-2">Eliminated</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">AI sub-processor access</td>
              <td className="p-2">Resume content is transmitted to an external AI inference provider.</td>
              <td className="p-2">Medium</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">International transfer</td>
              <td className="p-2">Hosting provider may process data outside the EEA.</td>
              <td className="p-2">Low</td>
            </tr>
            <tr className="border-b">
              <td className="p-2">Re-identification from cache</td>
              <td className="p-2">Hashed inputs could theoretically be reversed against known resumes.</td>
              <td className="p-2">Low</td>
            </tr>
          </tbody>
        </table>
      </LegalSection>

      {/* 4. Mitigations */}
      <LegalSection title="4. Mitigations">
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>No model training:</strong> the AI provider (LLMBase) applies zero data retention and does not train on user data.</li>
          <li><strong>EU-only AI inference:</strong> resume content is processed on EU servers (Germany, Netherlands, Finland, and Switzerland under the EU adequacy decision).</li>
          <li><strong>No server persistence of results:</strong> evaluation and generation outputs are delivered to the user&apos;s browser only.</li>
          <li><strong>Human-review right:</strong> users can request human review and contest any automated result within 14 days.</li>
          <li><strong>Strict output sanitisation:</strong> all AI-generated HTML is passed through a strict sanitiser (sanitize-html) that strips dangerous CSS and markup.</li>
          <li><strong>SCCs for third-country transfers:</strong> hosting/payment transfers outside the EEA are protected by Standard Contractual Clauses.</li>
          <li><strong>Access control & encryption:</strong> TLS in transit, least-privilege access, HttpOnly/JWT credit tokens.</li>
        </ul>
      </LegalSection>

      {/* 5. Sub-processors */}
      <LegalSection title="5. Sub-processors">
        <ul className="list-disc pl-5 space-y-1">
          {SUB_PROCESSORS.map((s, i) => (
            <li key={i}>
              <strong>{s.name}</strong> — {s.purpose}
            </li>
          ))}
        </ul>
      </LegalSection>

      {/* 6. Residual risk + conclusion */}
      <LegalSection title="6. Residual Risk and Conclusion">
        <p>
          After mitigations, the residual risk is assessed as <strong>low</strong>. The processing is
          necessary, proportionate and properly safeguarded. We do not consider that this processing
          requires prior consultation with the CNPD under Article 36. The DPIA will be reviewed at least
          annually, or whenever a material change occurs to the processing, the data, or the
          sub-processors.
        </p>
        <p className="text-muted-foreground mt-2">
          Related documents:{" "}
          <Link
            href="/privacy-policy"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Privacy Policy
          </Link>
          ,{" "}
          <Link
            href="/legal/ai-act"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            AI Act Compliance
          </Link>
          .
        </p>
      </LegalSection>

      {/* 7. Contact */}
      <LegalSection title="7. Contact">
        <p>
          Data protection enquiries:{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>
        </p>
      </LegalSection>

      <LegalAlert variant="info" title="About this document">
        This DPIA summary is self-drafted in good faith and reflects current CNPD and EDPB guidance. It
        is not legal advice. We update it as the law evolves. If you believe anything is inaccurate,
        contact {CONTACT.email}.
      </LegalAlert>
    </LegalPageLayout>
  )
}

export default DPIAPage
