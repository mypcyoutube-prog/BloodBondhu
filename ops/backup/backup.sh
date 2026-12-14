#!/usr/bin/env bash
# Daily MySQL backup: dump -> gzip -> gpg encrypt -> upload off-server.
# Install in /usr/local/bin/bloodbd-backup.sh, run from cron (see ops/README.md).
# Required env (put in /etc/bloodbd/backup.env, chmod 600):
#   DB_USER, DB_PASSWORD, DB_NAME
#   GPG_RECIPIENT   (public key fingerprint of the owner)
#   BACKUP_DIR      (default /var/backups/bloodbd)
#   OFFSITE_RCLONE  (e.g. "b2:bloodbd-backups" — rclone remote; empty = keep local only)
set -euo pipefail

source /etc/bloodbd/backup.env
BACKUP_DIR="${BACKUP_DIR:-/var/backups/bloodbd}"
STAMP="$(date +%F_%H%M)"
KEEP_DAILY=14
KEEP_WEEKLY=8

mkdir -p "$BACKUP_DIR"

echo "[backup] dumping ${DB_NAME}"
mysqldump --single-transaction --quick --routines --triggers \
  -u"$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" \
  | gzip > "$BACKUP_DIR/db_${STAMP}.sql.gz"

echo "[backup] encrypting"
gpg --yes --batch --encrypt --recipient "$GPG_RECIPIENT" \
  --output "$BACKUP_DIR/db_${STAMP}.sql.gz.gpg" "$BACKUP_DIR/db_${STAMP}.sql.gz"
shred -u "$BACKUP_DIR/db_${STAMP}.sql.gz"   # never keep plaintext dumps on disk

echo "[backup] uploads"
tar -czf "$BACKUP_DIR/uploads_${STAMP}.tar.gz" -C /var/www/bloodbd backend/uploads 2>/dev/null || true
gpg --yes --batch --encrypt --recipient "$GPG_RECIPIENT" \
  --output "$BACKUP_DIR/uploads_${STAMP}.tar.gz.gpg" "$BACKUP_DIR/uploads_${STAMP}.tar.gz" 2>/dev/null || true
rm -f "$BACKUP_DIR/uploads_${STAMP}.tar.gz"

# .env (contains secrets) — encrypted, off-site only
gpg --yes --batch --encrypt --recipient "$GPG_RECIPIENT" \
  --output "$BACKUP_DIR/env_${STAMP}.gpg" /var/www/bloodbd/backend/.env 2>/dev/null || true

if [ -n "${OFFSITE_RCLONE:-}" ]; then
  echo "[backup] uploading off-site"
  rclone copy "$BACKUP_DIR" "$OFFSITE_RCLONE/$(date +%Y-%m)" --max-depth 1
fi

echo "[backup] done: $BACKUP_DIR/db_${STAMP}.sql.gz.gpg (retain 14 dailies + 8 weeklies manually on the off-site bucket lifecycle rule)"
