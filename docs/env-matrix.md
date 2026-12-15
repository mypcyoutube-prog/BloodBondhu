# Environment variable matrix

Full lists live in each app's `.env.example`. This is the ownership map.

| Variable group | backend | admin-web | public-web | mobile (flavors) |
|----------------|---------|-----------|------------|------------------|
| PORT, NODE_ENV | yes     | -         | -          | -                |
| DB_HOST/PORT/USER/PASSWORD/NAME | yes | - | -          | -                |
| JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, ACCESS_TTL, REFRESH_TTL | yes | - | - | - |
| FIREBASE_SERVICE_ACCOUNT_PATH | yes | -    | -          | -                |
| CORS_ORIGINS   | yes     | -         | -          | -                |
| TRUST_PROXY (Nginx/Cloudflare hop, see below) | yes | - | - | - |
| DEV_AUTH_BYPASS | yes (dev only, forbidden in production) | - | - | - |
| VITE_API_BASE_URL | -    | yes       | yes        | -                |
| VITE_SITE_URL, VITE_PLAY_STORE_URL | - | -   | yes        | -                |
| API base URL per flavor | - | -      | -          | yes (dev/prod)   |
| google-services.json | - | -        | -          | yes (one per Firebase project: staging/prod) |

TRUST_PROXY: set it to `1` when Nginx proxies to the API on the same host
(`ops/nginx/api.example.com.conf`), or to a hop count / comma-separated
subnet list for deeper chains. Cloudflare in front of Nginx = `2`.
Never `true` on a public interface — clients could spoof `X-Forwarded-For`
and evade IP rate limits.

Rules:

- `.env` files are never committed; only `.env.example`.
- Firebase service account JSON lives in `backend/secrets/` (git-ignored).
- Frontends never hold secrets: only public base URLs.
