-- 005_donations.sql
-- Donation history + achievement badges.

CREATE TABLE donations (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  donor_id    BIGINT UNSIGNED NOT NULL,
  request_id  BIGINT UNSIGNED NULL,
  donated_at  DATE NOT NULL,
  district_id SMALLINT UNSIGNED NULL,
  upazila_id  SMALLINT UNSIGNED NULL,
  confirmed   TINYINT(1) NOT NULL DEFAULT 0,
  notes       VARCHAR(255) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_donations_donor (donor_id, donated_at),
  KEY idx_donations_request (request_id),
  KEY idx_donations_area_date (district_id, donated_at),
  CONSTRAINT chk_donations_date CHECK (donated_at <= CURDATE()),
  CONSTRAINT fk_donations_donor
    FOREIGN KEY (donor_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_donations_request
    FOREIGN KEY (request_id) REFERENCES blood_requests (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_donations_district
    FOREIGN KEY (district_id) REFERENCES districts (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_donations_upazila
    FOREIGN KEY (upazila_id) REFERENCES upazilas (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE badges (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  donation_count SMALLINT UNSIGNED NOT NULL,
  title_bn       VARCHAR(80) NOT NULL,
  title_en       VARCHAR(80) NOT NULL,
  description_bn VARCHAR(255) NULL,
  description_en VARCHAR(255) NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_badges_count (donation_count)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_badges (
  user_id    BIGINT UNSIGNED NOT NULL,
  badge_id   INT UNSIGNED NOT NULL,
  awarded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, badge_id),
  KEY idx_user_badges_badge (badge_id),
  CONSTRAINT fk_user_badges_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_user_badges_badge
    FOREIGN KEY (badge_id) REFERENCES badges (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
