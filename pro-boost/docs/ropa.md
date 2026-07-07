# Records of Processing Activities (RoPA)

> GDPR Article 30 — internal register of processing activities.
> Controller: **Miguel Moreira Areias** ("Pro Boost"), NIF 267363869, Porto, Portugal.
> Contact / DPO-equivalent: info@pro-boost.pt
> Last updated: June 2026. Review at least annually.

This register mirrors the data flows described in the public Privacy Policy, DPIA, and the
`DATA_RETENTION` / `SUB_PROCESSORS` constants in `lib/legal-constants.ts`.

## 1. Processing activities

| # | Purpose | Legal basis (GDPR) | Data categories | Data subjects | Recipients / sub-processors | Third-country transfer | Retention | Security measures |
|---|---------|--------------------|-----------------|---------------|-----------------------------|------------------------|-----------|-------------------|
| A1 | Sell credit packs, issue credit token, recover credits | Art. 6(1)(b) contract | Full name, email, payment id, JWT claims | Paying users | Stripe (US, SCCs) | Yes — US (SCCs) | Payment records: 10y (tax). Email for recovery: until credits consumed + 90d | HTTPS/TLS, HttpOnly `__Host-` JWT, KV replay protection |
| A2 | Evaluate resume text (12-criterion scoring) | Art. 6(1)(b) contract | Resume text, target role, job description, seniority, eval result, IP | Paying users | LLMBase (DE/EU); Railway Redis (eval cache hash) | No (EU); Switzerland under adequacy | Cache: 24h, keyed by SHA-256 hash (no raw text stored). Result: not persisted (returned to browser) | Strict JSON repair/retry, no model training (provider zero-retention) |
| A3 | Generate improved resume document | Art. 6(1)(b) contract | Resume text, form fields, cropped photo (optional) | Paying users | LLMBase (DE/EU); Puppeteer/Chromium (PDF) | No (EU) | Transient only — output delivered to browser; no server storage | Strict sanitize-html on AI output; photo injected server-side |
| A4 | Photo extraction & embedding | Art. 6(1)(b) contract | Photograph from uploaded PDF | Paying users | None beyond A2/A3 | N/A | Not stored after generation | No facial recognition / biometric processing |
| A5 | Security: rate limiting & CSRF | Art. 6(1)(f) legitimate interest | IP address, email, CSRF token, request count | All visitors | Railway Redis | EU (Railway) | Rate-limit window: sliding (short TTL). CSRF token: session | Sliding-window limiter; constant-time compare |
| A6 | Replay-prevention (credit tokens) | Art. 6(1)(f) legitimate interest | JTI (token id), email hash | Paying users | Railway Redis | EU (Railway) | 24h TTL (`setnxex`) | `setnxex` lock + Stripe CAS crosscheck |
| A7 | Audit/error logging | Art. 6(1)(f) legitimate interest | Error context, request id, non-content metadata | All visitors | Hosting (Railway — logs, EU West Amsterdam) | No — data stays in EU; Railway Corp. US-incorporated (SCCs) | Operational retention per platform; personal content not logged | Structured JSON logs; no raw resume text logged |
| A8 | Support & data-rights requests | Art. 6(1)(b)/(c) | Name, email, request details | Requesting users | None | N/A | Until request resolved + reasonable period | Email-based, access-controlled |

## 2. Sub-processors

| Sub-processor | Purpose | Location | Transfer basis |
|---------------|---------|----------|----------------|
| Stripe, Inc. | Payment processing | US | SCCs + Stripe DPA |
| LLMBase GmbH | AI inference (eval + generation) | DE / EU (+ CH under adequacy) | None / adequacy |
| Railway (Railway Corp.) | Application hosting + serverless compute + Redis (cache, rate-limit, JTI) | US-incorporated (deployed-region dependent) | SCCs + Railway DPA |

## 3. Notes

- Resume **text and results are not persisted** server-side beyond the short-lived evaluation cache
  (hash only) — a deliberate data-minimisation design.
- Where a third-country transfer exists (Stripe, Railway), it is protected by the European
  Commission's Standard Contractual Clauses (Decision 2021/914) and a completed Data Processing
  Addendum.
- This register is maintained as code in `lib/legal-constants.ts` (`DATA_RETENTION`, `SUB_PROCESSORS`,
  `BUSINESS`) so it stays in sync with the running system.
