import { NextPage } from "next"
import Link from "next/link"
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import { CONTACT, PRICING, LEGAL_DATES } from "@/lib/legal-constants"

const RefundPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Refund Policy"
      description="Our policy on refunds, credits, and chargebacks"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      {/* Section 1: Overview */}
      <LegalSection title="1. Overview">
        <p>
          {PRICING.refundPolicy.trim()}
        </p>
        <p className="text-muted-foreground mt-2">
          This Refund Policy applies to all purchases made through Pro Boost and is separate from
          your statutory{" "}
          <Link
            href="/withdrawal"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Right of Withdrawal
          </Link>
          .
        </p>
      </LegalSection>

      {/* Section 2: Non-Refundable Items */}
      <LegalSection title="2. Non-Refundable Items">
        <p className="mb-4">The following are not eligible for a refund:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>
            <strong>Consumed credits</strong> — Once a credit has been used to evaluate or generate
            a resume, the AI service has been delivered and the credit is non-refundable.
          </li>
          <li>
            <strong>Generated documents</strong> — Once AI generation is complete and the document
            has been delivered to you, the digital content has been consumed and is non-refundable.
          </li>
        </ul>
        <LegalAlert variant="info" title="Why These Are Non-Refundable">
          AI-generated content is a digital service that is delivered instantly upon consumption.
          Once the AI has processed your request and delivered results, the service has been fully
          rendered and cannot be returned.
        </LegalAlert>
      </LegalSection>

      {/* Section 3: Refundable Scenarios */}
      <LegalSection title="3. Refundable Scenarios">
        <p className="mb-4">
          We will consider refund requests in the following circumstances:
        </p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>
            <strong>Technical failure on our part</strong> — If a technical issue prevents us from
            delivering the AI service (e.g. the evaluation or generation fails due to a system error
            on our end), you are entitled to a full refund or a replacement credit.
          </li>
          <li>
            <strong>Duplicate charges</strong> — If you are charged more than once for the same
            credit pack purchase due to a payment processing error, the duplicate charge will be
            refunded in full.
          </li>
          <li>
            <strong>Exceptional circumstances</strong> — We evaluate exceptional cases on an
            individual basis. If you believe your situation warrants special consideration, please
            contact us with the details.
          </li>
        </ul>
      </LegalSection>

      {/* Section 4: How to Request a Refund */}
      <LegalSection title="4. How to Request a Refund">
        <p className="mb-4">
          To request a refund, send an email to:
        </p>
        <p className="mb-4">
          <strong>Email:</strong>{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>
        </p>
        <p className="mb-2">Please include the following in your refund request:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>
            Subject line: <strong>&quot;Refund Request&quot;</strong>
          </li>
          <li>Your full name and email address used for the purchase</li>
          <li>The payment ID (found in your confirmation email from Stripe)</li>
          <li>The reason for the refund request</li>
          <li>Date of purchase</li>
        </ul>
        <p className="text-muted-foreground">
          Incomplete requests may delay processing. Please provide as much detail as possible so we
          can assess your request promptly.
        </p>
      </LegalSection>

      {/* Section 5: Processing Timeline */}
      <LegalSection title="5. Processing Timeline">
        <p className="font-semibold mb-2">Review Period</p>
        <p className="mb-4">
          We will acknowledge receipt of your refund request within <strong>2 business days</strong>{" "}
          and aim to complete our review within <strong>7-14 business days</strong>.
        </p>
        <p className="font-semibold mb-2">Refund Processing</p>
        <p className="mb-4">
          If your refund is approved, the reimbursement will be processed within{" "}
          <strong>14 days</strong> using the same payment method used for the original purchase.
          The actual time for the refund to appear in your account depends on your bank or card
          issuer (typically 5-10 additional business days).
        </p>
        <p className="font-semibold mb-2">Partial Refunds</p>
        <p>
          For credit pack purchases where some but not all credits have been consumed, we may
          offer a partial refund for the unused portion at our discretion, calculated on a
          pro-rata basis.
        </p>
      </LegalSection>

      {/* Section 6: Right of Withdrawal */}
      <LegalSection title="6. Right of Withdrawal">
        <p className="mb-4">
          Your statutory right of withdrawal under EU law is separate from this Refund Policy.
          Under Directive 2011/83/EU, you have a 14-day right to withdraw from a distance contract
          without giving a reason.
        </p>
        <p>
          For full details, including the digital content exception and the model withdrawal form,
          please see our{" "}
          <Link
            href="/withdrawal"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Right of Withdrawal
          </Link>{" "}
          page.
        </p>
      </LegalSection>

      {/* Section 7: Chargebacks */}
      <LegalSection title="7. Chargebacks">
        <LegalAlert variant="warning" title="Contact Us First">
          Before initiating a chargeback through your bank or credit card company, we strongly
          encourage you to contact us directly. Chargebacks are time-consuming for all parties and
          can often be resolved more quickly through our standard refund process.
        </LegalAlert>
        <p className="mt-4 mb-4">
          If you believe you have been charged incorrectly or have not received the service you paid
          for, please email us at{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>{" "}
          before contacting your bank. We will make every effort to resolve the issue promptly.
        </p>
        <p className="text-muted-foreground">
          Please note that initiating a chargeback does not guarantee a refund, and disputes are
          ultimately resolved by your bank or card issuer according to their own policies and timelines.
        </p>
      </LegalSection>
    </LegalPageLayout>
  )
}

export default RefundPage
