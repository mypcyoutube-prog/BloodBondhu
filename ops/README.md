# ops/ — production operations (Part 13)

| Path | Purpose |
|---|---|
| `server/provision.sh` | One-time Ubuntu VPS provisioning (user, SSH, UFW, fail2ban, Node, MySQL, Nginx, Certbot) |
| `ecosystem.config.js` | PM2 cluster config for the backend |
| `nginx/api.example.com.conf` | API reverse proxy with Nginx-level rate limiting |
| `backup/backup.sh` | Daily mysqldump -> gzip -> GPG -> off-site (rclone); uploads + `.env` too |
| `backup/restore.sh` | Restore into a scratch DB + sanity checks (monthly drill) |
| `loadtest/anonymous-read.js` | k6 anonymous read load test (p95 < 500 ms @ 100 r/s) |

## Cron (crontab -e, as root)

```cron
# daily DB + uploads backup at 03:00
0 3 * * * /usr/local/bin/bloodbd-backup.sh >> /var/log/bloodbd/backup.log 2>&1
# monthly restore drill reminder (1st day, 10:00)
0 10 1 * * echo "Run: bloodbd-restore.sh <latest dump> bloodbd_restore_check" | mail -s "BloodBD monthly restore drill" you@example.com
```

## Monitoring setup (Task 5)

- **UptimeRobot:** monitors for `https://api.example.com/api/v1/health`, `https://example.com`, `https://admin.example.com` (5-min interval) -> Telegram/email alerts
- **Sentry:** backend (pino integration), admin-web, public-web — no PII in events
- **Crashlytics:** Flutter app, no personal data in log events
- **netdata** on the VPS: CPU/RAM/disk/MySQL alerts -> Telegram
- **MySQL slow query log:** `long_query_time = 1`, review weekly during the pilot

## Log rotation

pino -> PM2 log files in `/var/log/bloodbd/`; add a logrotate rule:

```
/var/log/bloodbd/*.log {
  daily
  rotate 14
  compress
  missingok
  notifempty
  copytruncate
}
```
