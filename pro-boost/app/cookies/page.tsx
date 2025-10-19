import { NextPage } from 'next'

const CookiesPage: NextPage = () => {
  return (
    <div className="container mx-auto px-4 py-8 prose dark:prose-invert max-w-3xl">
      <h1>Cookie Policy (Draft)</h1>
      <p>This cookie policy explains how cookies and similar technologies are used. Replace draft before production.</p>
      <h2>1. What Are Cookies?</h2>
      <p>Small text files stored on your device to enable site functionality.</p>
      <h2>2. Categories</h2>
      <ul>
        <li><strong>Essential</strong> – authentication, security, core features.</li>
        <li><strong>Analytics</strong> – usage metrics (loaded only after consent).</li>
        <li><strong>Marketing</strong> – remarketing / ads (none active yet / placeholder).</li>
      </ul>
      <h2>3. Managing Preferences</h2>
      <p>Use the cookie banner or reopen via the floating "Cookies" button to adjust choices.</p>
      <h2>4. Storage Duration</h2>
      <p>Consent cookie stored for 180 days unless revoked sooner.</p>
      <h2>5. Third Parties</h2>
      <p>Stripe (essential for payments). Analytics/marketing scripts only after consent.</p>
      <h2>6. Contact</h2>
      <p>privacy@example.com (replace)</p>
    </div>
  )
}

export default CookiesPage
