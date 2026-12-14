# BloodBD Public Website (public-web)

React + Vite SPA — Bangla-first, mobile-first, SEO-aware public website for the
blood donation platform. Same design tokens and API conventions as `admin-web`
(primary red `#C62828`, Hind Siliguri font, RTK Query, envelope responses).

## Commands

```bash
cp .env.example .env.local   # fill VITE_* values
npm install
npm run dev                  # http://localhost:5174
npm run typecheck
npm test                     # vitest (27 tests)
npm run build                # outputs dist/
npm run preview              # serve the production build locally
```

## Environment

| Variable             | Example                    | Purpose                      |
| -------------------- | -------------------------- | ---------------------------- |
| `VITE_API_BASE_URL`  | `https://api.example.com/api/v1` | Backend REST base      |
| `VITE_SITE_URL`      | `https://example.com`      | Canonical / OG URLs, sitemap |
| `VITE_PLAY_STORE_URL`| `https://play.google.com/...` | Download buttons          |
| `VITE_FIREBASE_*`    | (apiKey, authDomain, projectId, appId, messagingSenderId) | Web phone-OTP login |

## Routes and indexing

| Route              | Page                | Indexed?                          |
| ------------------ | ------------------- | --------------------------------- |
| `/`                | Home                | ✅ yes                            |
| `/hospitals`       | Hospital directory  | ✅ yes                            |
| `/events`          | Blood camp events   | ✅ yes                            |
| `/learn`           | Donation education  | ✅ yes                            |
| `/about`, `/volunteer`, `/download` | Static | ✅ yes                       |
| `/privacy`, `/terms`, `/delete-account` | Legal | ✅ yes                   |
| `/donors`          | Donor search        | ❌ noindex (search results, personal data) |
| `/requests`, `/requests/:id` | Request feed/detail | ❌ noindex (sensitive, expire) |
| `/request-blood`   | Request form        | ❌ noindex (requires login)       |
| `/login`, `/register`, `/account` | Auth area | ❌ noindex                |

`public/robots.txt` disallows the noindex routes and lists the sitemap.
`public/sitemap.xml` contains only the indexable pages — replace
`https://example.com/` with the real domain before deploying.

## SEO

- `src/lib/seo.ts` — a small `useSeo()` hook manages title, description,
  canonical, Open Graph/Twitter tags, `noindex`, and JSON-LD (Organization,
  FAQPage on the home page). No react-helmet-async dependency needed.
- Request detail pages are `noindex` by design; sharing uses Open Graph tags.
- **Dynamic OG image (simple plan):** a tiny endpoint on the backend or a
  Cloudflare Worker at `https://example.com/og/request-:id.png` that renders a
  1200×630 PNG with `@vercel/og`/`satori` (blood group, area, urgent badge) —
  no headless browser needed. Point `og:image` at that URL in
  `RequestDetailPage` once deployed.

## Deployment

1. `npm run build` → upload `dist/` to `/var/www/bloodbd/public-web/dist`.
2. Use `deploy/nginx.conf` (SPA fallback, gzip, immutable asset cache,
   security headers, CSP allowlisting Firebase and the API domain).
3. Put the Android App Links file at
   `/var/www/bloodbd/public-web/.well-known/assetlinks.json` — fill the
   `sha256_cert_fingerprints` from
   `keytool -list -printcert -jarfile app-release.aab` (Play App Signing key
   from the Play Console). See `deploy/nginx.conf` for the exact location block.
4. HTTPS via `certbot --nginx -d example.com -d www.example.com`.
5. Domain plan: `example.com` (this site), `admin.example.com` (admin panel),
   `api.example.com` (backend). Add both web origins to the backend
   `CORS_ORIGINS` allowlist.

## Privacy / safety notes

- No phone number ever renders in public HTML — call buttons hit the
  rate-limited, logged contact endpoints and require login.
- Volunteer form has a `website` honeypot field validated server-side
  (`POST /public/volunteer`).
- No cookies/analytics in v1; add a consent banner only if you later enable
  Plausible/Umami or similar.

## Backend additions (this part)

- `GET /api/v1/public/requests`, `GET /api/v1/public/requests/:id`,
  `GET /api/v1/public/hospitals`, `GET /api/v1/public/events` — sanitized
  anonymous endpoints (no phone numbers, no patient names).
- `POST /api/v1/public/volunteer` — moderated signup intent (honeypot).
- Migration `014_volunteers.sql`.

## Manual checks before launch

- Replace `example.com` in `robots.txt`, `sitemap.xml`, nginx config.
- Have a medical professional review `/learn` content.
- Lighthouse targets: Performance / SEO / Accessibility ≥ 90 (run on mobile).
