# Database layer (MySQL 8)

## Layout

```
database/
  migrations/     numbered .sql files, applied once each (tracked in schema_migrations)
  seeds/
    data/         CSVs: districts.csv, upazilas.csv, unions.csv (replace samples with full dataset)
    locations.js  CSV -> bulk insert (batches of 500, idempotent)
    badges.js     donation milestone badges (1, 5, 10, 25, 50)
    superAdmin.js first super_admin from SUPER_ADMIN_PHONE / SUPER_ADMIN_NAME env vars
  scripts/
    migrate.js    create DB if missing + apply pending migrations
    seed.js       run all seeds in order
    reset.js      DROP + migrate + seed (refuses NODE_ENV=production)
    verify.js     counts + consistency checks
  queries.sql     documented SQL for donor search, scoping, stats
```

## Setup

```bash
cd backend/database
cp ../../backend/.env.example .env      # or keep one .env at backend/ root
npm install                              # mysql2 + dotenv
npm run migrate
npm run seed
npm run verify
```

`.env` needs: `DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME` and for the
super admin seed `SUPER_ADMIN_PHONE` (+8801XXXXXXXXX) and `SUPER_ADMIN_NAME`.

## Location dataset (full Bangladesh data)

The CSVs in `seeds/data/` contain 5 sample rows each. Replace them with the full
open dataset:

1. **Districts + upazilas:** Bangladesh Bureau of Statistics (BBS) census zila/upazila
   lists, or the well-known open datasets on GitHub (search "bangladesh-geojson",
   "bangladesh districts upazilas csv" — e.g. nuhil/bangladesh-geojson for districts).
2. **Unions:** Local Government Division (LGD) lists (lgd.gov.bd) or open Kaggle /
   GitHub datasets of unions with upazila mapping.
3. Cross-check against Wikipedia pages "Districts of Bangladesh", "Upazilas of
   Bangladesh" and each division's upazila list.

### You MUST manually verify before launch

- **Counts:** exactly 64 districts, ~495 upazilas (verify current number — new
  upazilas are still being formed), ~4,500+ unions.
- **Spelling:** both Bangla and English names (e.g. Chattogram/Chittagong,
  Barishal/Barisal — use current official spellings), consistent everywhere.
- **New/renamed upazilas:** upazilas formed after the last census (e.g. Eidgaon in
  Cox's Bazar) — add them manually if your dataset predates them.
- **is_district_sadar flags:** exactly one sadar upazila per district (verify.js warns).
- **is_pourashava flags:** pourashava/municipality status changes over time —
  check the LGD list for the latest count.
- **IDs:** stable, never reused; if you change IDs later you must migrate references.
