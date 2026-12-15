-- 025_anonymized_phone.sql
-- The 30-day deletion finalizer anonymizes removed accounts by replacing
-- their phone with a non-dialable 'removed-<id>' placeholder so the original
-- number is immediately free for a new account (Privacy policy promise).
-- The original CHECK constraint only allowed real BD numbers, so this
-- migration relaxes it. Safe to re-run: drops/re-adds only when needed.

SET @chk := (
  SELECT COUNT(*) FROM information_schema.CHECK_CONSTRAINTS
   WHERE CONSTRAINT_SCHEMA = DATABASE()
     AND CONSTRAINT_NAME = 'chk_users_phone'
);
SET @ddl := IF(@chk > 0,
  'ALTER TABLE users DROP CONSTRAINT chk_users_phone',
  'SELECT 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @chk := (
  SELECT COUNT(*) FROM information_schema.CHECK_CONSTRAINTS
   WHERE CONSTRAINT_SCHEMA = DATABASE()
     AND CONSTRAINT_NAME = 'chk_users_phone_format'
);
SET @ddl := IF(@chk = 0,
  'ALTER TABLE users ADD CONSTRAINT chk_users_phone_format CHECK (phone REGEXP ''^([+]8801[3-9][0-9]{8}|removed-[0-9]{1,8})$'' OR phone IS NULL)',
  'SELECT 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
