# Deployment — architecture, sizing and server setup (Part 13)

## 1. Architecture (pilot and nationwide)

```
                       Cloudflare (free)  [DNS proxy, DDoS, TLS]
                       example.com | admin.example.com | api.example.com
                                        |
                          +-------------V-------------+
                          |   VPS  (Dhaka-adjacent)   |
                          |  Ubuntu 22.04 LTS         |
                          |  Nginx :443               |
                          |   |- example.com       -> public-web/dist (static)
                          |   |- admin.example.com -> admin-web/dist  (static)
                          |   '- api.example.com   -> 127.0.0.1:4000 (PM2 cluster x2)
                          |  Node.js 20 (PM2, dist/server.js)
                          |   |- cron jobs (escalation, reminders) in-process
                          |   '- uploads/ on local disk
                          |  MySQL 8  (127.0.0.1 only)
                          |  backups -> gpg -> rclone -> B2/S3 off-site
                          +---------------------------+
```

### Sizing

| Stage | Users | Server | Notes |
|---|---|---|---|
| Pilot (Rajshahi) | ≤ 5k | 2 vCPU / 4 GB / 60 GB SSD, ~$12–24/mo (Hetzner/DO/Vultr) | everything on one box |
| ~50k users | 4 vCPU / 8 GB / 100 GB SSD, ~$40–60/mo | PM2 ×2–4, MySQL tuned | add 2 GB swap |
| Growth | separate DB first | managed MySQL or dedicated DB VPS | then Redis + BullMQ, CDN + object storage for photos |

Cheaper pilot variant: 1 vCPU / 2 GB / 40 GB (~$6/mo). Risks: OOM during backup+build, load-test targets unreachable, slow escalation cron. Acceptable for a closed beta ≤1k users only.

**Server location:** Singapore or Mumbai — 30–60 ms RTT from Bangladesh. US/EU = 250–300 ms, noticeable on OTP and feeds. Bangladesh has no major cloud region; Singapore is the standard tradeoff.

## 2. Provisioning (step by step)

1. `ssh root@SERVER` → `bash ops/server/provision.sh deploy` — creates the `deploy` sudo user, SSH keys only, UFW (22/80/443), fail2ban, unattended-upgrades, timezone Asia/Dhaka, Node 20, PM2, MySQL 8 (localhost-only, dedicated `bloodbd_app` user), Nginx, Certbot, rclone, GPG.
2. `certbot --nginx -d example.com -d api.example.com -d admin.example.com` (DNS on Cloudflare, grey-cloud during issuance).
3. Deploy backend: `.env` at `/var/www/bloodbd/backend/.env` (`chmod 600`), then migrations + seeds + first super_admin (see `backend/database/README.md`).
4. Nginx: `ops/nginx/api.example.com.conf` for the API; the `public-web/deploy/nginx.conf` pattern for both web domains.
5. `pm2 start ops/ecosystem.config.js --env production && pm2 save && pm2 startup`.
6. Backups: cron + `ops/backup/backup.sh` (see `ops/README.md`); import your GPG public key; configure the off-site rclone remote.
7. Restore drill: run `ops/backup/restore.sh <file>` into a scratch DB **monthly**.

## 3. Environment matrix

| | staging | production |
|---|---|---|
| Firebase project | bloodbd-dev | bloodbd-prod (separate!) |
| DB | bloodbd_staging | bloodbd |
| Domain | staging.example.com | example.com |
| CORS_ORIGINS | staging origins only | the two prod web origins |
| DEV_AUTH_BYPASS | possible | MUST be absent/false (server throws on startup) |

Never copy production data into staging — seed staging with fake data.

## 4. CI/CD

- `.github/workflows/ci.yml` — typecheck + tests + build for backend, admin-web, public-web on every push/PR.
- `.github/workflows/deploy.yml` — manual dispatch to staging/production: backend upload → migrate → `pm2 reload` (zero-downtime cluster reload), web builds → static dirs; last 5 releases kept for rollback (`ln -sfn releases/<old> current && pm2 reload`).

**GitHub Secrets needed:** `DEPLOY_HOST`, `DEPLOY_SSH_KEY` (deploy user's private key). Flutter CI (optional): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
