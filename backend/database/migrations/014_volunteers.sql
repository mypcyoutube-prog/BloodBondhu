-- 014_volunteers.sql — public website volunteer/moderator applications
CREATE TABLE IF NOT EXISTS volunteers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  district_id SMALLINT UNSIGNED NULL,
  upazila_id SMALLINT UNSIGNED NULL,
  message VARCHAR(500) NULL,
  status ENUM('new', 'reviewed', 'rejected') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_volunteers_district FOREIGN KEY (district_id) REFERENCES districts (id) ON DELETE SET NULL,
  CONSTRAINT fk_volunteers_upazila FOREIGN KEY (upazila_id) REFERENCES upazilas (id) ON DELETE SET NULL,
  INDEX idx_volunteers_status_created (status, created_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
