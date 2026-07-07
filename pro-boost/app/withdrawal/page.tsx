import { NextPage } from "next"
import { LegalPageLayout } from "@/components/legal/LegalPageLayout"
import { LegalSection } from "@/components/legal/LegalSection"
import { LegalAlert } from "@/components/legal/LegalAlert"
import { COMPANY, CONTACT, AUTHORITIES, LEGAL_DATES, WITHDRAWAL } from "@/lib/legal-constants"

const WithdrawalPage: NextPage = () => {
  return (
    <LegalPageLayout
      title="Right of Withdrawal"
      description="Your statutory right to cancel a purchase within 14 days under EU law"
      lastUpdated={LEGAL_DATES.lastUpdated}
    >
      {/* Section 1: Your Right of Withdrawal */}
      <LegalSection title="1. Your Right of Withdrawal">
        <p>
          Under Article 9 of Directive 2011/83/EU on consumer rights, you have the right to withdraw
          from a distance contract (i.e. online purchases) within <strong>{WITHDRAWAL.periodDays} days</strong>{" "}
          without giving any reason.
        </p>
        <p>
          The withdrawal period starts on the day the contract is concluded — that is, the date your
          payment is confirmed. You are not required to provide a justification for exercising this right.
        </p>
        <p className="text-muted-foreground">
          This right applies to all consumers within the European Union purchasing goods or services
          through distance contracts (online, telephone, or other remote means).
        </p>
      </LegalSection>

      {/* Section 2: Withdrawal Procedure */}
      <LegalSection title="2. Withdrawal Procedure">
        <p className="mb-4">
          To exercise your right of withdrawal, you must send us an unambiguous statement of your
          decision to withdraw. You can do this by emailing us at:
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
        <p className="mb-2">Your withdrawal notification must include:</p>
        <ul className="list-disc pl-5 space-y-1 mb-4">
          <li>Your full name</li>
          <li>Your email address used for the purchase</li>
          <li>The payment ID (Stripe PaymentIntent ID from your confirmation email)</li>
          <li>The date of purchase</li>
        </ul>
        <p className="text-muted-foreground">
          Please use the subject line <strong>&quot;Withdrawal Request&quot;</strong> to help us process your
          request promptly. You may also use the Model Withdrawal Form provided in Section 5 below.
        </p>
      </LegalSection>

      {/* Section 3: Effects of Withdrawal */}
      <LegalSection title="3. Effects of Withdrawal">
        <p className="mb-4">
          If you withdraw from this contract, we will reimburse all payments received from you without
          undue delay and in any event no later than <strong>{WITHDRAWAL.refundPeriodDays} days</strong>{" "}
          from the day on which we are informed of your decision to withdraw.
        </p>
        <p className="mb-4">
          We will carry out the reimbursement using the same means of payment as you used for the
          initial transaction, unless you have expressly agreed otherwise. In any event, you will not
          incur any fees as a result of the reimbursement.
        </p>
        <LegalAlert variant="info" title="Refund Method">
          Refunds are processed through Stripe and will appear on the same payment method used
          for the original purchase. Processing times depend on your bank or card issuer (typically
          5-10 business days).
        </LegalAlert>
      </LegalSection>

      {/* Section 4: Exception: Digital Content */}
      <LegalSection title="4. Exception: Digital Content">
        <LegalAlert variant="warning" title="Digital Content Exception">
          {WITHDRAWAL.digitalContentException}
        </LegalAlert>
        <p className="mt-4 mb-2">
          When you purchase credits and then proceed to use the Service (i.e. the moment you confirm an
          AI evaluation of your resume), the digital content is delivered immediately. Just before the
          evaluation begins, you are asked to confirm the following consent statement:
        </p>
        <p className="italic text-muted-foreground mb-4">
          &quot;I understand Pro Boost delivers the AI evaluation and improved resume immediately, so I
          consent to begin the service and acknowledge that I thereby waive my 14-day right of withdrawal
          for this purchase.&quot;
        </p>
        <p>
          By checking the consent box and confirming the evaluation, you explicitly consent to the immediate
          delivery of the digital service, which invokes the exception under Article 16(m) of
          Directive 2011/83/EU. This means your right of withdrawal is waived from the moment the
          AI service begins processing your request. Your consent is recorded and timestamped with the
          evaluation for our records.
        </p>
      </LegalSection>

      {/* Section 5: Model Withdrawal Form */}
      <LegalSection title="5. Model Withdrawal Form">
        <p className="mb-4">
          As required by Annex I(B) of Directive 2011/83/EU, below is the standard withdrawal form
          you may use (but are not obliged to) to notify us of your decision to withdraw:
        </p>
        <div className="rounded-md bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 p-6 whitespace-pre-line text-sm">
{`(To be completed and returned only if you wish to withdraw from the contract)

To: ${COMPANY.fullName}, ${CONTACT.address.street}, ${CONTACT.address.postalCode} ${CONTACT.address.city}
Email: ${CONTACT.email}

I hereby give notice that I withdraw from my contract for the purchase of the following goods / provision of the following service:

[... insert description of goods or service ...]

Ordered on: [... insert date of order ...]

Name: [... insert your full name ...]

Address: [... insert your address ...]

Signature: [... insert signature — optional for electronic submissions ...]

Date: [... insert date ...]`}
        </div>
        <p className="text-muted-foreground mt-2">
          You may send this form by email to{" "}
          <a
            href={`mailto:${CONTACT.email}`}
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {CONTACT.email}
          </a>
          {" "}or by any other unambiguous statement. You are not required to use this exact form.
        </p>
      </LegalSection>

      {/* Section 6: Contact */}
      <LegalSection title="6. Contact">
        <p className="mb-4">
          If you have questions about your right of withdrawal, please contact us:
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
        <p className="mb-4">
          <strong>EU Online Dispute Resolution:</strong>{" "}
          <a
            href={AUTHORITIES.odr.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            {AUTHORITIES.odr.url}
          </a>
        </p>
        <p>
          <strong>Address:</strong><br />
          {COMPANY.fullName}<br />
          {CONTACT.address.street}<br />
          {CONTACT.address.postalCode} {CONTACT.address.city}
        </p>
      </LegalSection>
    </LegalPageLayout>
  )
}

export default WithdrawalPage
