-- 022_notices.sql — notice board (national / district / upazila / union)
CREATE TABLE IF NOT EXISTS notices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  body TEXT NOT NULL,
  type ENUM('general', 'urgent', 'event', 'safety') NOT NULL DEFAULT 'general',
  scope_level ENUM('national', 'district', 'upazila', 'union') NOT NULL DEFAULT 'district',
  district_id SMALLINT UNSIGNED NULL,
  upazila_id SMALLINT UNSIGNED NULL,
  union_id MEDIUMINT UNSIGNED NULL,
  image_url VARCHAR(500) NULL,
  is_pinned TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('draft', 'pending_approval', 'published', 'rejected', 'expired', 'hidden')
    NOT NULL DEFAULT 'draft',
  starts_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  approved_by BIGINT UNSIGNED NULL,
  approved_at TIMESTAMP NULL,
  reject_reason VARCHAR(500) NULL,
  deleted_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_notices_district FOREIGN KEY (district_id) REFERENCES districts (id) ON DELETE SET NULL,
  CONSTRAINT fk_notices_upazila FOREIGN KEY (upazila_id) REFERENCES upazilas (id) ON DELETE SET NULL,
  CONSTRAINT fk_notices_union FOREIGN KEY (union_id) REFERENCES unions (id) ON DELETE SET NULL,
  INDEX idx_notices_feed (status, scope_level, district_id, upazila_id, union_id, expires_at),
  INDEX idx_notices_pinned (is_pinned, starts_at),
  INDEX idx_notices_created_by (created_by)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notice_reads (
  notice_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notice_id, user_id),
  CONSTRAINT fk_notice_reads_notice FOREIGN KEY (notice_id) REFERENCES notices (id) ON DELETE CASCADE,
  CONSTRAINT fk_notice_reads_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  INDEX idx_notice_reads_user (user_id, read_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
