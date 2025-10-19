import { NextPage } from 'next'

const TermsPage: NextPage = () => {
  return (
    <div className="container mx-auto px-4 py-8 prose dark:prose-invert max-w-3xl">
      <h1>Terms of Service (Draft)</h1>
      <p>This is a placeholder. Provide real terms before production launch.</p>
      <h2>1. Service Description</h2>
      <p>AI assisted document generation (resumes, business cards, email signatures) and resume evaluation.</p>
      <h2>2. User Responsibilities</h2>
      <p>Users must provide accurate information and ensure they have rights to uploaded content.</p>
      <h2>3. Payments & Refunds</h2>
      <p>All prices in EUR incl. applicable VAT (if any). Add your refund policy here.</p>
      <h2>4. Data Protection</h2>
      <p>Personal data processed according to the Privacy Policy. Users can exercise EU GDPR rights by contacting support.</p>
      <h2>5. Limitation of Liability</h2>
      <p>Insert limitations compliant with local law. Do not exclude liability for intent, gross negligence, or mandatory rights.</p>
      <h2>6. Contact</h2>
      <p>Email: replace-with-contact@example.com</p>
    </div>
  )
}

export default TermsPage
