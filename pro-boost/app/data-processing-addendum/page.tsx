import { NextPage } from 'next'

const DPA: NextPage = () => {
  return (
    <div className="container mx-auto px-4 py-8 prose dark:prose-invert max-w-3xl">
      <h1>Data Processing Addendum (Draft)</h1>
      <p>This draft is provided as a placeholder. Replace with a signed DPA if you process EU personal data on behalf of controllers.</p>
      <h2>1. Roles</h2>
      <p>Customer = Data Controller. Pro Boost = Data Processor.</p>
      <h2>2. Subject Matter</h2>
      <p>Generation and evaluation of professional documents using AI tooling.</p>
      <h2>3. Categories of Data</h2>
      <ul>
        <li>Identification: name, email, role, company.</li>
        <li>Resume content (experience, education, skills).</li>
        <li>Payment metadata (handled by Stripe as separate processor).</li>
      </ul>
      <h2>4. Sub‑processors</h2>
      <p>Current: Stripe (payments), Google AI APIs (content generation/evaluation) – replace with full list & links.</p>
      <h2>5. International Transfers</h2>
      <p>Any transfers outside the EEA based on Standard Contractual Clauses. Add details before go‑live.</p>
      <h2>6. Data Subject Rights Assistance</h2>
      <p>Processor assists Controller by responding to requests via documented process (insert contact email).</p>
      <h2>7. Security Measures (Summary)</h2>
      <ul>
        <li>Encrypted transport (HTTPS / TLS)</li>
        <li>Access control & principle of least privilege</li>
        <li>Audit of sub‑processors annually</li>
      </ul>
      <h2>8. Deletion / Return</h2>
      <p>Upon termination, data is deleted within configurable retention (default 30 days) unless law requires retention.</p>
      <h2>9. Contact</h2>
      <p>privacy@example.com (placeholder)</p>
    </div>
  )
}

export default DPA
