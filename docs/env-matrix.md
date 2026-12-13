# Environment variable matrix

Full lists live in each app's `.env.example`. This is the ownership map.

| Variable group | backend | admin-web | public-web | mobile (flavors) |
|----------------|---------|-----------|------------|------------------|
| PORT, NODE_ENV | yes     | -         | -          | -                |
| DB_HOST/PORT/USER/PASSWORD/NAME | yes | - | -          | -                |
| JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, ACCESS_TTL, REFRESH_TTL | yes | - | - | - |
| FIREBASE_SERVICE_ACCOUNT_PATH | yes | -    | -          | -                |
| CORS_ORIGINS   | yes     | -         | -          | -                |
| DEV_AUTH_BYPASS | yes (dev only, forbidden in production) | - | - | - |
| VITE_API_BASE_URL | -    | yes       | yes        | -                |
| VITE_SITE_URL, VITE_PLAY_STORE_URL | - | -   | yes        | -                |
| API base URL per flavor | - | -      | -          | yes (dev/prod)   |
| google-services.json | - | -        | -          | yes (one per Firebase project: staging/prod) |

Rules:

- `.env` files are never committed; only `.env.example`.
- Firebase service account JSON lives in `backend/secrets/` (git-ignored).
- Frontends never hold secrets: only public base URLs.
