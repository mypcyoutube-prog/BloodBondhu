-- 026_role_rename_registration_fields.sql
-- Part 1 of the redesign: role-model rename + new registration/profile fields
-- + policy-version consent mechanism. Safe to re-run (guards via
-- information_schema before each DDL).
--
-- Role renames (data first, then the column is narrowed):
--   super_admin        -> owner               (Web Admin)
--   district_leader    -> district_moderator  (one per district)
--   upazila_mod        -> upazila_moderator   (nominated by district_moderator,
--                                             active only after owner approval)
--   district_assistant -> volunteer           (legacy mapping; legacy_role keeps
--                                             the original value for audit.
--                                             New proposals of the old role are
--                                             no longer possible.)
-- union_mod is kept unchanged in this part.
--
-- New users columns (all optional so existing rows and clients keep working):
--   village_ward             step 4 optional address refinement
--   health_notes             step 5 disease/medication notes (max 500)
--   exercises_regularly      step 5 regular exercise yes/no
--   last_donation_volume_ml  step 5 donation volume (350/450)
--   consent_policy_version   which policy text the user accepted (NULL = old
--                            account that has not re-consented yet)
--   consent_policy_at        when the user accepted that policy version
--
-- Policy version: CURRENT_POLICY_VERSION row in app_settings drives the
-- re-consent flow. Accounts whose consent_policy_version differs from it get
-- requires_policy_reconsent=true on login until they accept again.

-- ---------------------------------------------------------------------------
-- 1. role_assignments.legacy_role (audit trail of the pre-rename value)
-- ---------------------------------------------------------------------------
SET @col := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE()
     AND TABLE_NAME = 'role_assignments'
     AND COLUMN_NAME = 'legacy_role'
);
SET @ddl := IF(@col = 0,
  'ALTER TABLE role_assignments ADD COLUMN legacy_role VARCHAR(32) NULL AFTER role',
  'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- 2. Widen the role ENUM so both old and new names exist during the rename
-- ---------------------------------------------------------------------------
SET @ddl := 'ALTER TABLE role_assignments MODIFY role ENUM(
  ''super_admin'',''owner'',
  ''district_leader'',''district_moderator'',
  ''district_assistant'',''upazila_mod'',''upazila_moderator'',
  ''union_mod'',''volunteer''
) NOT NULL';
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3. Rename the data (idempotent: only rows still holding old names move)
UPDATE role_assignments SET role = 'owner'              WHERE role = 'super_admin';
UPDATE role_assignments SET role = 'district_moderator' WHERE role = 'district_leader';
UPDATE role_assignments SET role = 'upazila_moderator'  WHERE role = 'upazila_mod';
UPDATE role_assignments SET role = 'volunteer'          WHERE role = 'district_assistant';

-- 4. Preserve the original role name in legacy_role (audit history intact)
UPDATE role_assignments
   SET legacy_role = CASE role
     WHEN 'owner' THEN 'super_admin'
     WHEN 'district_moderator' THEN 'district_leader'
     WHEN 'upazila_moderator' THEN 'upazila_mod'
     WHEN 'volunteer' THEN 'district_assistant'
     ELSE role
   END
 WHERE legacy_role IS NULL;

-- 5. Narrow the ENUM to the final role set
SET @ddl := 'ALTER TABLE role_assignments MODIFY role ENUM(
  ''owner'',''district_moderator'',''upazila_moderator'',''union_mod'',''volunteer''
) NOT NULL';
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- 6. users: new registration/profile columns
-- ---------------------------------------------------------------------------
SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'village_ward');
SET @ddl := IF(@col = 0,
  'ALTER TABLE users ADD COLUMN village_ward VARCHAR(120) NULL AFTER address_line',
  'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'health_notes');
SET @ddl := IF(@col = 0,
  'ALTER TABLE users ADD COLUMN health_notes VARCHAR(500) NULL AFTER village_ward',
  'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'exercises_regularly');
SET @ddl := IF(@col = 0,
  'ALTER TABLE users ADD COLUMN exercises_regularly TINYINT(1) NULL AFTER health_notes',
  'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'last_donation_volume_ml');
SET @ddl := IF(@col = 0,
  'ALTER TABLE users ADD COLUMN last_donation_volume_ml SMALLINT UNSIGNED NULL AFTER last_donation_date',
  'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'consent_policy_version');
SET @ddl := IF(@col = 0,
  'ALTER TABLE users ADD COLUMN consent_policy_version VARCHAR(20) NULL AFTER consent_age18',
  'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'consent_policy_at');
SET @ddl := IF(@col = 0,
  'ALTER TABLE users ADD COLUMN consent_policy_at DATETIME NULL AFTER consent_policy_version',
  'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- 7. Policy version setting (drives the re-consent flow)
-- ---------------------------------------------------------------------------
INSERT INTO app_settings (setting_key, setting_value)
VALUES ('current_policy_version', '2026-01')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
