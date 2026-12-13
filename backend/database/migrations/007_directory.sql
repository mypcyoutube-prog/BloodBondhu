-- 007_directory.sql
-- Hospitals / blood banks / clinics and blood camp events.
-- Also links blood_requests.hospital_id (column created in 004) to hospitals.

CREATE TABLE hospitals (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name_bn     VARCHAR(160) NOT NULL,
  name_en     VARCHAR(160) NOT NULL,
  type        ENUM('hospital','blood_bank','clinic') NOT NULL DEFAULT 'hospital',
  district_id SMALLINT UNSIGNED NOT NULL,
  upazila_id  SMALLINT UNSIGNED NOT NULL,
  union_id    MEDIUMINT UNSIGNED NULL,
  address     VARCHAR(255) NULL,
  phone       VARCHAR(16) NULL,
  map_link    VARCHAR(500) NULL,
  is_active   TINYINT(1) NOT NULL DEFAULT 1,
  is_hidden   TINYINT(1) NOT NULL DEFAULT 0,
  created_by  BIGINT UNSIGNED NULL,
  deleted_at  DATETIME NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_hospitals_area (district_id, upazila_id, is_active),
  KEY idx_hospitals_type (type, is_active),
  CONSTRAINT fk_hospitals_district
    FOREIGN KEY (district_id) REFERENCES districts (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_hospitals_upazila
    FOREIGN KEY (upazila_id) REFERENCES upazilas (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_hospitals_union
    FOREIGN KEY (union_id) REFERENCES unions (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_hospitals_creator
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE blood_requests
  ADD CONSTRAINT fk_requests_hospital
  FOREIGN KEY (hospital_id) REFERENCES hospitals (id)
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE events (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title_bn    VARCHAR(160) NOT NULL,
  title_en    VARCHAR(160) NULL,
  description TEXT NULL,
  event_type  ENUM('blood_camp','awareness') NOT NULL DEFAULT 'blood_camp',
  venue       VARCHAR(255) NULL,
  district_id SMALLINT UNSIGNED NOT NULL,
  upazila_id  SMALLINT UNSIGNED NOT NULL,
  union_id    MEDIUMINT UNSIGNED NULL,
  starts_at   DATETIME NOT NULL,
  ends_at     DATETIME NULL,
  status      ENUM('pending','approved','rejected','cancelled','completed') NOT NULL DEFAULT 'pending',
  created_by  BIGINT UNSIGNED NOT NULL,
  approved_by BIGINT UNSIGNED NULL,
  deleted_at  DATETIME NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_events_area_time (district_id, upazila_id, starts_at),
  KEY idx_events_status_time (status, starts_at),
  CONSTRAINT fk_events_district
    FOREIGN KEY (district_id) REFERENCES districts (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_events_upazila
    FOREIGN KEY (upazila_id) REFERENCES upazilas (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_events_union
    FOREIGN KEY (union_id) REFERENCES unions (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_events_creator
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_events_approver
    FOREIGN KEY (approved_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE event_interests (
  event_id   BIGINT UNSIGNED NOT NULL,
  user_id    BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (event_id, user_id),
  KEY idx_event_interests_user (user_id),
  CONSTRAINT fk_event_interests_event
    FOREIGN KEY (event_id) REFERENCES events (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_event_interests_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
