-- 002_users.sql
-- One account = donor AND requester. Phone is the identity (E.164).
-- Scope columns (district_id, upazila_id, union_id) are mandatory (union optional).

CREATE TABLE users (
  id                      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  phone                   VARCHAR(16) NOT NULL,
  firebase_uid            VARCHAR(128) NULL,
  name                    VARCHAR(120) NOT NULL,
  blood_group             ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NOT NULL,
  gender                  ENUM('male','female','other') NOT NULL,
  birth_date              DATE NOT NULL,
  photo_url               VARCHAR(500) NULL,
  address_line            VARCHAR(255) NULL,
  weight_kg               TINYINT UNSIGNED NULL,
  language                ENUM('bn','en') NOT NULL DEFAULT 'bn',
  district_id             SMALLINT UNSIGNED NOT NULL,
  upazila_id              SMALLINT UNSIGNED NOT NULL,
  union_id                MEDIUMINT UNSIGNED NULL,
  last_donation_date      DATE NULL,
  last_active_at          DATETIME NULL,
  is_available            TINYINT(1) NOT NULL DEFAULT 1,
  is_verified             TINYINT(1) NOT NULL DEFAULT 0,
  status                  ENUM('active','suspended','removed') NOT NULL DEFAULT 'active',
  fcm_token               VARCHAR(255) NULL,
  consent_privacy         TINYINT(1) NOT NULL DEFAULT 0,
  consent_donor_listing   TINYINT(1) NOT NULL DEFAULT 1,
  consent_notifications   TINYINT(1) NOT NULL DEFAULT 1,
  consent_age18           TINYINT(1) NOT NULL DEFAULT 0,
  suspended_reason        VARCHAR(500) NULL,
  deleted_at              DATETIME NULL,
  created_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_phone (phone),
  UNIQUE KEY uq_users_firebase_uid (firebase_uid),
  KEY idx_donor_search (blood_group, district_id, upazila_id, union_id, is_available),
  KEY idx_users_district_status (district_id, status),
  KEY idx_users_upazila_status (upazila_id, status),
  KEY idx_users_union_status (union_id, status),
  KEY idx_users_available_last_active (is_available, last_active_at),
  CONSTRAINT chk_users_phone CHECK (phone REGEXP '^\\+8801[3-9][0-9]{8}$'),
  CONSTRAINT chk_users_weight CHECK (weight_kg IS NULL OR weight_kg BETWEEN 20 AND 200),
  CONSTRAINT fk_users_district
    FOREIGN KEY (district_id) REFERENCES districts (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_users_upazila
    FOREIGN KEY (upazila_id) REFERENCES upazilas (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_users_union
    FOREIGN KEY (union_id) REFERENCES unions (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
