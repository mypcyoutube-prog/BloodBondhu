# Security hardening checklist (Part 13, Task 6)

## OWASP walkthrough, mapped to this app

| Risk | Status / control |
|---|---|
| A01 Broken access control | Scope middleware on every admin endpoint (enforced by `backend/tests/route-audit.test.ts`); roles re-checked in DB, never from JWT claims; union_mod isolation proven in `tests/roles.test.ts` |
| A02 Cryptographic failures | HTTPS everywhere (HSTS), refresh tokens stored as SHA-256 hashes, tokens in memory on clients, `.env` 600 |
| A03 Injection | 100% parameterized mysql2 queries (repo convention), Zod validation on every input |
| A04 Insecure design | Daily request limits, report auto-hide threshold, broadcast approval flow, soft deletes + purge waiting period |
| A05 Misconfiguration | helmet, strict CORS allowlist, DEV_AUTH_BYPASS throws in production, MySQL not exposed (UFW + bind 127.0.0.1) |
| A06 Vulnerable components | `npm audit` in CI, Dependabot on, lockfiles committed |
| A07 Auth failures | Firebase Phone Auth, authLimiter (10/15min), Nginx `api_auth` zone 1 r/s, refresh rotation with reuse detection (revokes all) |
| A08 Integrity | No user-rendered HTML (no `dangerouslySetInnerHTML` anywhere), `safeUrl()` for links, CSP headers |
| A09 Logging failures | pino logs, audit_logs append-only, **never log tokens or phone numbers** |
| A10 SSRF | No outbound user-controlled URLs except FCM; `map_link` rendered as a link, never fetched |

## IDOR spot-checks (verify in staging)

- `GET /requests/:id` with a hidden/deleted id → 404 for normal users ✅ (tests)
- `GET /users/:id/public` → never contains phone ✅
- `POST /donors/:id/contact-request` → 20/day cap + `contact_reveals` log ✅
- `POST /admin/requests/:id/hide` outside scope → 403 OUT_OF_SCOPE ✅

## Route coverage audit

`cd backend && npx vitest run tests/route-audit.test.ts` — walks the Express router tree and fails if any non-public route lacks `authenticate`/`optionalAuth`, any auth route outside the public set is unauthenticated, or any `/admin` route lacks authentication + authorization middleware.

## Secrets rotation plan

| Secret | How often | How |
|---|---|---|
| JWT_ACCESS_SECRET / JWT_REFRESH_SECRET | quarterly or on suspicion | rotate both; refresh tokens die with the old secret (users re-login), access tokens die in ≤15 min |
| DB password | yearly | `ALTER USER ... IDENTIFIED BY`, update `.env`, `pm2 reload` |
| Firebase service account | yearly | new key in Google Console → replace file → restart |
| Deploy SSH key | yearly or on staff change | new keypair, remove old from `authorized_keys` |

## CORS / cookies / CSRF

- CORS: explicit origin allowlist (`CORS_ORIGINS`), credentials enabled only for the two web origins.
- Refresh token lives in memory (not cookies) → no CSRF surface on the API; if you ever move it to an httpOnly cookie, add `SameSite=Lax`, `Secure`, and CSRF tokens on mutations.

## DDoS / abuse

- Cloudflare free in front (proxy mode): hides the VPS IP, absorbs L7 floods, free TLS. Con for BD traffic: ~20–40 ms added; keep API responses uncached at the edge.
- Nginx `limit_req` zones (general 20 r/s, auth 1 r/s) + app-level limiters.

## Self-service pentest checklist (small budget)

1. `nmap -p- SERVER_IP` → only 22/80/443 open.
2. Unauthenticated curl pass over every `/api/v1/*` route → expect 401/403 everywhere except the public set (the route-audit test list).
3. Replay a captured refresh token after logout → must fail, with reuse detection revoking the token family.
4. Register two accounts; try each other's `/requests/mine`, `/notifications/:id` → 403/404.
5. Send `blood_group=<script>` and `note=' OR 1=1--` into create-request → stored safely, rendered as text.
6. Upload `photo.php` renamed to `.jpg`, and an oversized 3 MB file → rejected.
7. `for i in $(seq 1 30); do curl -X POST .../auth/verify-token; done` → 429 after the limit.

## Moderator / super_admin account protections

- Moderator phone views are logged server-side (`audit_logs`) and surfaced in the admin UI.
- Sensitive actions are two-step: purge requires typed `DELETE`; removals and delete-approvals need explicit confirmation.
- Recommended next steps (v1.1): session list + "new device logged in" notification, re-confirm OTP before `purge` and before changing owner settings, optional TOTP 2FA for super_admin on the admin panel.
