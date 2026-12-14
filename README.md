# BloodBD — Bangladesh Blood Donation Platform

A nationwide blood donation network for all 64 districts of Bangladesh.
Users register as donors, request blood, and search donors by location.
A hierarchical moderation system (district -> upazila -> union) controls content.
UI language: Bangla (default) and English.

## লোকালে চালানো (VS Code) — Quick Start

### ০. আগে ইনস্টল করুন

- **Node.js 20+** — [nodejs.org](https://nodejs.org) (LTS)
- **MySQL 8** — [MySQL Community Server](https://dev.mysql.com/downloads/installer/)
  ⚠️ XAMPP ব্যবহার করবেন না — XAMPP-এ MariaDB থাকে, কিছু MySQL 8 ফিচারে সমস্যা হয়।
- **VS Code** + Git

### ১. কোড ডাউনলোড

```bash
git clone https://github.com/mypcyoutube-prog/BloodBondhu.git
cd BloodBondhu
code .
```

### ২. ডাটাবেস তৈরি (একবার)

MySQL-এ লগইন করে (root):

```sql
CREATE DATABASE bloodbd CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'bloodbd'@'localhost' IDENTIFIED BY 'localdev123';
GRANT ALL PRIVILEGES ON bloodbd.* TO 'bloodbd'@'localhost';
FLUSH PRIVILEGES;
```

### ৩. Backend চালু (টার্মিনাল ১)

`backend/.env` ফাইল বানান (নিচের কনটেন্ট পেস্ট করুন):

```env
NODE_ENV=development
PORT=4000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=bloodbd
DB_PASSWORD=localdev123
DB_NAME=bloodbd
JWT_ACCESS_SECRET=localdev-access-secret-0123456789abcdef0123456789abcdef
JWT_REFRESH_SECRET=localdev-refresh-secret-fedcba98765432100123456789abcdef
ACCESS_TTL=15m
REFRESH_TTL=30d
FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/firebase-service-account.json
CORS_ORIGINS=http://localhost:5173,http://localhost:5174,http://localhost:8080
DEV_AUTH_BYPASS=true
UPLOAD_DIR=./uploads
PUBLIC_BASE_URL=http://localhost:4000
SUPER_ADMIN_PHONE=+8801700000000
SUPER_ADMIN_NAME=Owner
```

তারপর:

```bash
cd backend
npm install
node database/scripts/migrate.js   # ১৪টি migration
node database/scripts/seed.js      # লোকেশন, badge, super_admin
npm run dev                        # http://localhost:4000
```

চেক: ব্রাউজারে `http://localhost:4000/api/v1/health` → `{"success":true,...}`

> Firebase ছাড়াই টেস্ট করতে `DEV_AUTH_BYPASS=true` রাখুন (শুধু লোকালে!)।
> লগইন: `POST /auth/dev-login` দিয়ে `{"phone":"+8801700000000"}` — এই ফোন নম্বরটি super_admin।

### ৪. Admin Panel চালু (টার্মিনাল ২)

`admin-web/.env`:

```env
VITE_API_BASE_URL=http://localhost:4000/api/v1
VITE_SITE_URL=http://localhost:5173
```

```bash
cd admin-web
npm install
npm run dev    # http://localhost:5173
```

### ৫. Public Website চালু (টার্মিনাল ৩)

`public-web/.env`:

```env
VITE_API_BASE_URL=http://localhost:4000/api/v1
VITE_SITE_URL=http://localhost:5174
VITE_PLAY_STORE_URL=https://play.google.com/store/apps/details?id=bloodbd.app
```

```bash
cd public-web
npm install
npm run dev    # http://localhost:5174
```

VS Code-এ তিনটি আলাদা টার্মিনাল খুলুন (Terminal → New Terminal), প্রতিটিতে একটি করে সার্ভার।

### ৬. টেস্ট করবেন যেভাবে

1. `http://localhost:5174` — public সাইট খুলবে (কাউন্টার, হাসপাতাল, রিকোয়েস্ট লিস্ট)
2. `http://localhost:5173` — admin panel; Firebase key না থাকলে OTP লগইন কাজ করবে না —
   তখন API-তে dev-login দিয়ে টোকেন নিয়ে টেস্ট করুন (Postman/curl), অথবা Firebase
   টেস্ট প্রজেক্ট সেট আপ করুন।
3. Flutter অ্যাপ (ঐচ্ছিক): `mobile/` ফোল্ডারে `flutter run` — এর জন্য Flutter SDK লাগবে।

### টেস্ট চালানো

```bash
cd backend      && npm test     # ৫৫ টেস্ট
cd admin-web    && npm test     # ২৩ টেস্ট
cd public-web   && npm test     # ২৭ টেস্ট
```

⚠️ **মনে রাখবেন:** লোকাল `.env` গুলো git-এ যায় না (gitignore) — প্রতি মেশিনে আলাদা করে বানাতে হয়।
production-এ `DEV_AUTH_BYPASS=false` রাখতে হবে।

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
