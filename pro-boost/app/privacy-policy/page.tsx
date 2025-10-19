import { NextPage } from "next";

const PrivacyPolicyPage: NextPage = () => {
  return (
    <div className="container mx-auto px-4 py-8 prose dark:prose-invert max-w-3xl">
      <h1>Privacy Policy (Draft)</h1>
      <p>
        This draft is a placeholder. Replace with a reviewed policy before
        production. Last updated:{" "}
        {new Date().toISOString().substring(0, 10)}
      </p>

      <h2>1. Controller</h2>
      <p>
        Company / Individual Name (replace). Contact:{" "}
        <a href="mailto:privacy@example.com">privacy@example.com</a>
      </p>

      <h2>2. Data We Process</h2>
      <ul>
        <li>Account / contact data: name, email (if collected)</li>
        <li>
          Document input data: resume content, business card details, email
          signature fields
        </li>
        <li>Usage & device data (only if analytics consent given)</li>
        <li>
          Payment metadata (processed by Stripe as separate controller/processor)
        </li>
      </ul>

      <h2>3. Purposes & Legal Bases</h2>
      <table>
        <thead>
          <tr>
            <th>Purpose</th>
            <th>Legal Basis (GDPR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Provide AI document generation / evaluation</td>
            <td>Art. 6(1)(b) performance of contract</td>
          </tr>
          <tr>
            <td>Payment processing</td>
            <td>Art. 6(1)(b)</td>
          </tr>
          <tr>
            <td>Analytics (optional)</td>
            <td>Art. 6(1)(a) consent</td>
          </tr>
          <tr>
            <td>Security / fraud prevention</td>
            <td>Art. 6(1)(f) legitimate interest</td>
          </tr>
          <tr>
            <td>Marketing (if implemented)</td>
            <td>Art. 6(1)(a) consent</td>
          </tr>
        </tbody>
      </table>

      <h2>4. Cookies & Tracking</h2>
      <p>
        Only essential cookies by default. Analytics / marketing cookies loaded
        after explicit consent via the cookie banner. Users can reopen
        preferences at any time.
      </p>

      <h2>5. AI Processing</h2>
      <p>
        User-provided text is sent to third-party AI APIs (Google) solely to
        generate the requested output. Do not submit sensitive personal data.
        Insert retention & redaction details here.
      </p>

      <h2>6. Data Retention</h2>
      <p>
        Generated documents retained locally in the browser unless persisted
        server-side (currently none / placeholder). Payment records retained
        according to tax law.
      </p>

      <h2>7. Data Sharing / Recipients</h2>
      <ul>
        <li>Stripe (payments) – card data never touches our servers.</li>
        <li>Google AI API – text processing for generation/evaluation.</li>
        <li>Hosting provider (insert name).</li>
      </ul>

      <h2>8. International Transfers</h2>
      <p>
        If data leaves the EEA, safeguarded by Standard Contractual Clauses. List
        services & regions explicitly.
      </p>

      <h2>9. Your Rights</h2>
      <p>
        Access, rectification, erasure, restriction, portability, objection,
        withdraw consent (future effect). Lodge complaint with a supervisory
        authority.
      </p>

      <h2>10. Security</h2>
      <p>
        Transport encryption (HTTPS), access controls, minimal data storage. Add
        specifics as implemented.
      </p>

      <h2>11. Children</h2>
      <p>
        Service not directed to children under 16. Do not submit data for minors.
      </p>

      <h2>12. Contact</h2>
      <p>
        Email:{" "}
        <a href="mailto:privacy@example.com">privacy@example.com</a> (replace)
      </p>
    </div>
  );
};

export default PrivacyPolicyPage;
