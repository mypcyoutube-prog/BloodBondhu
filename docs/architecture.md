# Architecture

## System diagram (text)

```
                 +--------------+   +--------------+   +----------------+
                 | Flutter app  |   |  Admin panel |   |  Public website|
                 | (donors/mods)|   | (moderators) |   | (SEO, public)  |
                 +------+-------+   +------+-------+   +-------+--------+
                        | HTTPS            | HTTPS             | HTTPS
                        +----------+-------+-------------------+
                                   v
                        +---------------------+
                        |  Nginx (TLS, gzip,  |
                        |  rate limit, cache) |
                        +----------+----------+
                 api.example.com   |  example.com / admin.example.com (static)
                                   v
                        +---------------------+
                        |  Node.js + Express  |
                        |  REST API /api/v1   |
                        |  (PM2 cluster)      |
                        +---+------------+----+
                            |            |
              mysql2 pool   |            | firebase-admin SDK
                            v            v
                  +--------------+   +---------------------+
                  |   MySQL 8    |   | Firebase            |
                  | (localhost)  |   | - Phone Auth (OTP)  |
                  | utf8mb4      |   | - FCM push          |
                  +--------------+   +---------------------+
```

## Data flow highlights

1. **Login:** client does Firebase Phone Auth -> gets ID token -> `POST /auth/verify-token`
   -> server verifies with firebase-admin -> issues own JWT (access 15m) + refresh token
   (64-byte random; only SHA-256 hash stored).
2. **Donor search:** one optimized query on `users` using composite index
   `(blood_group, district_id, upazila_id, union_id, is_available)`; auto-widens
   union -> upazila -> district when results < 5.
3. **Moderation:** every moderator query goes through scope middleware; scope is re-read
   from `role_assignments` in the DB (never trusted from the JWT) for writes.
4. **Escalation:** a cron job every 5 minutes promotes unanswered requests
   union -> upazila -> district and closes expired ones (MySQL GET_LOCK for multi-instance safety).

## Pilot -> nationwide growth path

| Stage            | Users  | Setup                                                                 |
|------------------|--------|-----------------------------------------------------------------------|
| Pilot (Rajshahi) | 0-5k   | 1 VPS: Nginx + API (PM2 x2) + MySQL on same box, local disk photos    |
| ~50k             |        | 1 VPS 2vCPU/4GB -> move MySQL to its own 2vCPU/4GB box or managed DB; Redis for rate-limit/cache; photos to object storage |
| Nationwide       | 200k+  | API behind load balancer (2+ nodes), MySQL primary + replica, BullMQ + Redis for jobs/FCM, CDN for photos and web assets |

## Server location

Latency to Bangladesh is best from **Singapore / Mumbai / Chennai** regions of
major clouds (typically 30-60 ms from Dhaka). US/EU regions add 250 ms+ and make
OTP and search feel slow. Tradeoff: Singapore usually costs slightly more than
US regions; for this app latency wins.

## Deletion & privacy model

- Everything user-generated uses soft deletes (`status` / `deleted_at`).
- Only super_admin can approve deletions and purge (permanently remove) after a
  30-day waiting window.
- Phone numbers are sensitive: never in public HTML/JSON; "Call" button +
  logged reveal endpoint (max 20/day/user).
