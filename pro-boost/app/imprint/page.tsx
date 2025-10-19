import { NextPage } from 'next'

const ImprintPage: NextPage = () => {
  return (
    <div className="container mx-auto px-4 py-8 prose dark:prose-invert max-w-3xl">
      <h1>Imprint / Legal Notice (Draft)</h1>
      <p>Required for many EU jurisdictions (e.g. Germany). Replace placeholders before production.</p>
      <h2>Service Provider</h2>
      <p>Company Name / Sole Proprietor<br/>Street Address<br/>Postal Code City<br/>Country</p>
      <p>Contact: contact@example.com<br/>Phone: +00 000 000000</p>
      <h2>Registration</h2>
      <p>Trade Register / VAT ID: (Insert if applicable)</p>
      <h2>Represented By</h2>
      <p>Name of legal representative.</p>
      <h2>Supervisory Authority</h2>
      <p>(If a regulated profession – otherwise remove)</p>
      <h2>EU Dispute Resolution</h2>
      <p>European Commission provides a platform for Online Dispute Resolution (ODR): https://ec.europa.eu/consumers/odr</p>
    </div>
  )
}

export default ImprintPage
