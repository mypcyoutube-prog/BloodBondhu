# BloodBD Admin Panel

React 18 + Vite + TypeScript admin panel for all moderator levels and the owner
(super_admin). Bangla default UI, role-based menus, server-enforced permissions.

## Setup

```bash
cd admin-web
npm install
cp .env.example .env      # set VITE_API_BASE_URL
npm run dev               # http://localhost:5173
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Type check (`tsc -b`) + production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm test` | Vitest (permission matrix, PermissionGate, menu-by-role) |
| `npm run typecheck` | `tsc --noEmit` |

## Login

Firebase web phone auth (invisible reCAPTCHA) -> `POST /auth/verify-token` ->
`GET /roles/my`. Users without an active moderator role see "no admin access".
Tokens stay in memory; on 401 the refresh token rotates once and retries.

## Role -> menu matrix (from `src/lib/permissions.ts`)

| Page | super | leader | assistant | upazila | union |
| --- | :-: | :-: | :-: | :-: | :-: |
| Dashboard | ✓ | ✓ | ✓ | ✓ | ✓ |
| Requests | ✓ | ✓ | ✓ | ✓ | ✓ |
| Users | ✓ | ✓ | ✓ | ✓ | ✓ |
| Appointments | ✓ | ✓ | — | ✓ | — |
| Delete requests (approve/purge) | ✓ | — | — | — | — |
| Reports | ✓ | ✓ | ✓ | ✓ | ✓ |
| Broadcasts | ✓ | ✓ | ✓ | ✓ | ✓ |
| Events | ✓ | ✓ | ✓ | ✓ | ✓ |
| Hospitals | ✓ | ✓ | ✓ | — | — |
| Audit logs | ✓ | ✓ | ✓ | ✓ | ✓ |
| Settings | ✓ | — | — | — | — |

The UI only hides actions — the backend scope middleware is the real security layer.

## Deploy

```bash
npm run build
# serve dist/ as static files with SPA fallback:
# location / { try_files $uri $uri/ /index.html; }
```

Set `VITE_API_BASE_URL=https://api.example.com/api/v1` at build time and the
Firebase web config vars (`VITE_FIREBASE_*`). Never put secrets in the bundle.

## Notes

- Bundle warning: the main chunk is ~1.1 MB (recharts + firebase). Code-split
  with `manualChunks` (recharts, firebase) when it matters.
- Phone numbers are masked everywhere; "Reveal" calls the logged endpoint.
- Idle timeout: 30 min, with a 5-min warning banner.
