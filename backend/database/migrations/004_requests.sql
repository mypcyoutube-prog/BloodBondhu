-- 004_requests.sql
-- Blood requests + donor responses ("I will come").
-- Status flow: active -> hidden -> delete_requested -> deleted (soft), and
-- active -> fulfilled | closed. No DELETE endpoint ever exists (purge is separate, Part 6).

CREATE TABLE blood_requests (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  requester_id        BIGINT UNSIGNED NOT NULL,
  patient_name        VARCHAR(120) NULL,
  blood_group         ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NOT NULL,
  bags_needed         TINYINT UNSIGNED NOT NULL,
  hospital_id         BIGINT UNSIGNED NULL,
  hospital_name       VARCHAR(160) NOT NULL,
  district_id         SMALLINT UNSIGNED NOT NULL,
  upazila_id          SMALLINT UNSIGNED NOT NULL,
  union_id            MEDIUMINT UNSIGNED NULL,
  contact_phone       VARCHAR(16) NOT NULL,
  note                VARCHAR(500) NULL,
  is_urgent           TINYINT(1) NOT NULL DEFAULT 0,
  needed_by           DATETIME NOT NULL,
  status              ENUM('active','hidden','delete_requested','deleted','fulfilled','closed') NOT NULL DEFAULT 'active',
  escalated_level     ENUM('union','upazila','district') NOT NULL DEFAULT 'union',
  last_moderation_at  DATETIME NULL,
  reported_count      SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  hidden_by           BIGINT UNSIGNED NULL,
  hidden_reason       VARCHAR(500) NULL,
  delete_requested_by BIGINT UNSIGNED NULL,
  delete_requested_at DATETIME NULL,
  closed_reason       VARCHAR(255) NULL,
  fulfilled_at        DATETIME NULL,
  deleted_at          DATETIME NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_requests_feed (status, district_id, upazila_id, union_id),
  KEY idx_requests_urgent (status, is_urgent, needed_by),
  KEY idx_requests_requester (requester_id, status),
  KEY idx_requests_blood (blood_group, status, needed_by),
  KEY idx_requests_escalation (status, escalated_level, last_moderation_at),
  KEY idx_requests_hospital (hospital_id),
  CONSTRAINT chk_requests_bags CHECK (bags_needed BETWEEN 1 AND 10),
  CONSTRAINT fk_requests_requester
    FOREIGN KEY (requester_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_requests_district
    FOREIGN KEY (district_id) REFERENCES districts (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_requests_upazila
    FOREIGN KEY (upazila_id) REFERENCES upazilas (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_requests_union
    FOREIGN KEY (union_id) REFERENCES unions (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_requests_hidden_by
    FOREIGN KEY (hidden_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_requests_delete_requested_by
    FOREIGN KEY (delete_requested_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- hospital_id FK is added in 007_directory.sql because hospitals is created later.

CREATE TABLE request_responses (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id BIGINT UNSIGNED NOT NULL,
  donor_id   BIGINT UNSIGNED NOT NULL,
  message    VARCHAR(255) NULL,
  status     ENUM('pending','confirmed','cancelled') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_response_request_donor (request_id, donor_id),
  KEY idx_responses_donor (donor_id, status),
  CONSTRAINT fk_responses_request
    FOREIGN KEY (request_id) REFERENCES blood_requests (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_responses_donor
    FOREIGN KEY (donor_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
