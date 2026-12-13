-- 008_notifications.sql
-- Per-user notifications and area broadcasts (broadcasts may need super_admin approval).

CREATE TABLE notifications (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  type       VARCHAR(50) NOT NULL,
  title      VARCHAR(200) NOT NULL,
  body       VARCHAR(500) NULL,
  ref_type   VARCHAR(40) NULL,
  ref_id     BIGINT UNSIGNED NULL,
  data       JSON NULL,
  is_read    TINYINT(1) NOT NULL DEFAULT 0,
  read_at    DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user_read (user_id, is_read, created_at),
  KEY idx_notifications_type (type, created_at),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE broadcasts (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title           VARCHAR(200) NOT NULL,
  body            VARCHAR(1000) NOT NULL,
  audience        ENUM('country','district','upazila','union') NOT NULL,
  district_id     SMALLINT UNSIGNED NULL,
  upazila_id      SMALLINT UNSIGNED NULL,
  union_id        MEDIUMINT UNSIGNED NULL,
  blood_group     ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NULL,
  status          ENUM('pending','approved','rejected','sent') NOT NULL DEFAULT 'pending',
  sent_by         BIGINT UNSIGNED NOT NULL,
  approved_by     BIGINT UNSIGNED NULL,
  recipient_count INT UNSIGNED NOT NULL DEFAULT 0,
  review_reason   VARCHAR(500) NULL,
  reviewed_at     DATETIME NULL,
  sent_at         DATETIME NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_broadcasts_status (status, created_at),
  KEY idx_broadcasts_sender (sent_by),
  KEY idx_broadcasts_audience (audience, district_id, upazila_id, union_id),
  CONSTRAINT fk_broadcasts_sender
    FOREIGN KEY (sent_by) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_broadcasts_approver
    FOREIGN KEY (approved_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_broadcasts_district
    FOREIGN KEY (district_id) REFERENCES districts (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_broadcasts_upazila
    FOREIGN KEY (upazila_id) REFERENCES upazilas (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_broadcasts_union
    FOREIGN KEY (union_id) REFERENCES unions (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
