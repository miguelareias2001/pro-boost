# public/ assets to add (binary — can't be code-generated)

The metadata in `app/layout.tsx` + `app/manifest.ts` references these. Drop them
here before driving traffic. All can be made free in Canva/Figma.

| File | Size | Purpose |
|------|------|---------|
| `favicon.ico` | multi-size .ico | Browser tab icon |
| `icon.png` | 512×512 | PWA / Android icon (also used maskable 192) |
| `apple-icon.png` | 180×180 | iOS home-screen icon |
| `og.png` | 1200×630 | Social share card (WhatsApp/LinkedIn/Reddit/iMessage) |

**og.png guidance:** brand purple (#7c3aed) background, big "Pro Boost" wordmark,
tagline "AI Resume Scoring — 12 criteria, ATS-optimized", keep text large and
centered (edges get cropped on different platforms).

Until these are added, links shared to social render as bare-URL text (low CTR)
and the tab shows a generic icon — not blocking, but ship before paid traffic.
