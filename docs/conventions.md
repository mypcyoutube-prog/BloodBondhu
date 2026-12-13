# Conventions (binding for all parts)

## API response envelope

Success:
```json
{ "success": true, "data": { } }
```

Error:
```json
{ "success": false, "error": { "code": "OUT_OF_SCOPE", "message": "Human readable" } }
```

## Error codes (stable, UPPER_SNAKE)

| Code | HTTP | Meaning |
|------|------|---------|
| validation_error | 422 | Zod validation failed |
| unauthorized | 401 | No/invalid token |
| invalid_token | 401 | Access token bad/expired |
| refresh_token_reuse | 401 | Refresh token replay -> all sessions revoked |
| forbidden_role | 403 | Missing role |
| out_of_scope | 403 | Item outside moderator scope |
| account_suspended | 403 | User suspended |
| account_removed | 403 | User removed |
| not_found | 404 | Route or resource |
| request_limit_reached | 429 | Daily request creation limit |
| rate_limited | 429 | Rate limiter |
| already_has_role | 409 | User already holds an active role |
| phone_already_registered | 409 | Duplicate registration |
| internal_error | 500 | Unhandled |

## Pagination

Every list endpoint accepts `page` (1-based) and `limit` (default 20, capped per endpoint).
Response meta: `{ page, limit, total, total_pages }`.

## Naming

- DB: snake_case, plural tables; every table has `created_at`, `updated_at` where relevant.
- API paths: lowercase plural (`/requests`, `/donors`, `/assignments`).
- TypeScript: camelCase; Zod schemas in `*.schema.ts`; routes/controllers/services per module.

## i18n rule

No user-facing string hard-coded anywhere. Backend user-visible strings also get
Bangla templates (Part 7). Frontends keep all strings in ARB / i18n JSON files;
Bangla is the default locale.

## Safety rules

- Parameterized queries only; no string concatenation into SQL.
- Soft delete everywhere; permanent purge is super_admin-only.
- Every moderation/appointment state change writes `audit_logs`.
- Scope checks live in middleware + SQL WHERE fragments, never only in the UI.
