#!/usr/bin/env bash
# Restore a gpg-encrypted dump into a scratch database (monthly drill or DR).
# Usage: bloodbd-restore.sh db_2025-01-15_0300.sql.gz.gpg [target_db]
set -euo pipefail

FILE="${1:?usage: bloodbd-restore.sh <dump.sql.gz.gpg> [target_db]}"
TARGET="${2:-bloodbd_restore_check}"

source /etc/bloodbd/backup.env

echo "[restore] decrypting $FILE"
TMP="$(mktemp /tmp/restore.XXXXXX.sql.gz)"
trap 'rm -f "$TMP"' EXIT
gpg --batch --decrypt --output "$TMP" "$FILE"

mysql -u"$DB_USER" -p"$DB_PASSWORD" -e "CREATE DATABASE IF NOT EXISTS \`$TARGET\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

echo "[restore] importing into $TARGET (this can take minutes)"
gunzip -c "$TMP" | mysql -u"$DB_USER" -p"$DB_PASSWORD" "$TARGET"

echo "[restore] sanity checks"
mysql -u"$DB_USER" -p"$DB_PASSWORD" -e "
  USE \`$TARGET\`;
  SELECT (SELECT COUNT(*) FROM districts) AS districts_64,
         (SELECT COUNT(*) FROM users) AS users,
         (SELECT COUNT(*) FROM blood_requests) AS requests;
"
echo "[restore] OK — verify counts (districts must be 64), then drop the scratch DB:
  mysql -u$DB_USER -p -e 'DROP DATABASE \`$TARGET\`;'"
