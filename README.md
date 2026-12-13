# BloodBD — Bangladesh Blood Donation Platform

A nationwide blood donation network for all 64 districts of Bangladesh.
Users register as donors, request blood, and search donors by location.
A hierarchical moderation system (district -> upazila -> union) controls content.
UI language: Bangla (default) and English.

## Monorepo layout

| Folder       | What it is                          | Built in  |
|--------------|-------------------------------------|-----------|
| `backend/`   | Node.js + Express REST API (TS)     | Parts 2-7 |
| `backend/database/` | MySQL 8 migrations + seeds   | Part 2    |
| `mobile/`    | Flutter app (donors & requesters)   | Parts 8-10|
| `admin-web/` | React admin panel (moderators)      | Part 11   |
| `public-web/`| React public website (SEO, Bangla)  | Part 12   |
| `docs/`      | Architecture and conventions        | Part 1    |

## Core stack decisions

- **Database access:** mysql2 (raw SQL, parameterized) — chosen for full control of the
  composite donor-search index and query tuning. Decision made at Part 2.
- **Auth:** Firebase Phone Auth (OTP) -> server verifies the Firebase ID token -> our own
  JWT access token (15m) + opaque refresh token (SHA-256 hash stored in DB).
- **Roles:** super_admin > district_leader > district_assistant > upazila_mod > union_mod > user.
  Scope is enforced server-side in every query (Part 4).
- **JSON envelope:** `{ success, data, error: { code, message } }` on every endpoint.

## Documents

- [docs/architecture.md](docs/architecture.md) — system diagram, data flow, growth plan
- [docs/conventions.md](docs/conventions.md) — API envelope, error codes, pagination, naming, i18n rules
- [docs/env-matrix.md](docs/env-matrix.md) — which env vars belong to which app

## Status

- [x] Part 1 — monorepo scaffolding, docs, conventions
- [ ] Part 2 — database migrations + Bangladesh location seed
- [ ] Part 3 — backend foundation + Firebase OTP auth + JWT
- [ ] Part 4 — roles, scope middleware, appointments
- [ ] Part 5 — users, profile, donor search
- [ ] Part 6 — blood requests, moderation, escalation
- [ ] Part 7 — notifications (FCM), broadcast, events, stats
- [ ] Part 8 — Flutter foundation + onboarding
- [ ] Part 9 — Flutter main screens
- [ ] Part 10 — Flutter moderator area + polish
- [ ] Part 11 — React admin panel
- [ ] Part 12 — React public website
- [ ] Part 13 — deployment, security, launch
