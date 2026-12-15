-- 024_fcm_token_unique.sql
-- One user per FCM token: a device belongs to a single account.
--
-- What it changes, in order:
--   1. Deduplication: when several accounts hold the SAME fcm_token, the
--      account with the most recent users.updated_at keeps the token
--      (ties broken by the higher id); every other account's token is
--      set to NULL.
--   2. Hard guard: unique index uq_one_user_per_fcm_token on
--      users.fcm_token. MySQL unique keys allow many NULLs, so users
--      without a device stay valid. The runtime service also clears the
--      token from previous owners before registering it for a new user.
--
-- Idempotent: the dedup UPDATE is naturally re-runnable and the index
-- creation checks information_schema first, so the whole file can be
-- re-run manually without errors.

-- 1) Keep the token only for the most recently updated user.
UPDATE users
SET fcm_token = NULL
WHERE id IN (
  SELECT id FROM (
    SELECT u.id
    FROM users u
    JOIN users w
      ON w.fcm_token = u.fcm_token
     AND (w.updated_at > u.updated_at
          OR (w.updated_at = u.updated_at AND w.id > u.id))
    WHERE u.fcm_token IS NOT NULL
  ) losers
);

-- 2) Unique index, created only when missing (safe to re-run).
SET @idx_exists = (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND INDEX_NAME = 'uq_one_user_per_fcm_token'
);
SET @ddl = IF(
  @idx_exists = 0,
  'ALTER TABLE users ADD UNIQUE KEY uq_one_user_per_fcm_token (fcm_token)',
  'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
