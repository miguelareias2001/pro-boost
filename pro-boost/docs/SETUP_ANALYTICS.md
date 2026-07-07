# Analytics setup — self-hosted Umami (€0)

Pro Boost ships privacy-friendly, anonymous, cookie-less analytics via a
self-hosted **Umami** instance. It is **disabled by default** (renders nothing)
until you set two env vars. This keeps the "no analytics" policy copy accurate
until you actively switch it on.

## Why self-hosted (not Plausible Cloud)
€0 budget. Umami is MIT-licensed, runs on Railway's free/cheap tier, and its
default mode sets **no cookies** and collects **no personal data** — only
aggregated pageviews. This stays compatible with the ePrivacy "cookieless
analytics don't need consent" position many EU DPAs take.

## 1. Deploy Umami on Railway
1. Railway → New Project → Deploy from GitHub repo → `umami-software/umami`.
2. Add a PostgreSQL plugin (Umami needs a DB).
3. Set `DATABASE_URL` to the Postgres connection string.
4. Deploy, open the Umami URL, log in (default admin/umami — **change it**).
5. Add a website → set the domain to your Pro Boost domain → copy the
   **Website ID** and note the script URL (e.g. `https://umami.yourdomain.com/script.js`).

## 2. Enable on Pro Boost
Set these env vars on the Pro Boost Railway service:
```
NEXT_PUBLIC_UMAMI_WEBSITE_ID=<id from Umami>
NEXT_PUBLIC_UMAMI_SRC=https://umami.yourdomain.com/script.js
```
Redeploy. The `<script>` is injected only when both are set.

## 3. Update the policy copy (REQUIRED before enabling)
Before driving traffic with analytics on, the 4 pages that promise "no
analytics" must be softened to "anonymous, cookie-less analytics". The current
code already reflects this — they say analytics **may** be used in cookie-less,
anonymous form. Re-read them before launch:
- `app/privacy-policy/page.tsx`
- `app/cookies/page.tsx`
- `app/pt/politica-de-privacidade/page.tsx`

## What Umami (in this config) does NOT do
- Set cookies
- Collect email, name, or any account data (we have no accounts)
- Cross-site track
- Feed advertising networks

If you ever change Umami to a cookie/more-intrusive mode, you MUST update the
cookie policy and add a consent gate.
