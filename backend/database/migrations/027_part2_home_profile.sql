-- Part 2 (Screens 11-16): home banners, featured donors, user preferences,
-- self-deactivation. Idempotent: safe to run twice.

-- 1) users.status gains 'inactive' (self-deactivated). Widen only; existing
--    data keeps its values.
ALTER TABLE users
  MODIFY COLUMN status ENUM('active','suspended','removed','inactive') NOT NULL DEFAULT 'active';

-- 2) User preferences (Screen 16): theme + push toggles.
--    MySQL has no ADD COLUMN IF NOT EXISTS, so each column is checked via
--    information_schema first (same pattern as 024/025) to stay idempotent.
SET @col_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'theme'
);
SET @ddl = IF(
  @col_exists = 0,
  "ALTER TABLE users ADD COLUMN theme ENUM('system','light','dark') NOT NULL DEFAULT 'system' AFTER language",
  'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'push_enabled'
);
SET @ddl = IF(
  @col_exists = 0,
  'ALTER TABLE users ADD COLUMN push_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER theme',
  'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @col_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'push_prefs'
);
SET @ddl = IF(
  @col_exists = 0,
  'ALTER TABLE users ADD COLUMN push_prefs JSON NULL AFTER push_enabled',
  'SELECT 1'
);
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3) Admin-managed home banner carousel (Screen 11).
CREATE TABLE IF NOT EXISTS banners (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  title_bn      VARCHAR(120) NOT NULL,
  title_en      VARCHAR(120) NOT NULL,
  subtitle_bn   VARCHAR(255) NULL,
  subtitle_en   VARCHAR(255) NULL,
  cta_label_bn  VARCHAR(60)  NULL,
  cta_label_en  VARCHAR(60)  NULL,
  image_url     VARCHAR(500) NULL,
  link_url      VARCHAR(500) NULL,
  sort_order    INT NOT NULL DEFAULT 0,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4) Featured (pinned) donors for the home dashboard (Screen 11).
CREATE TABLE IF NOT EXISTS featured_donors (
  user_id    BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  pinned_by  BIGINT UNSIGNED NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  pinned_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_featured_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_featured_pinner FOREIGN KEY (pinned_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
