-- 001_locations.sql
-- Districts, upazilas, unions for all of Bangladesh.
-- utf8mb4 everywhere; Bangla names are first-class data, not display strings.

CREATE TABLE districts (
  id         SMALLINT UNSIGNED NOT NULL,
  name_bn    VARCHAR(120) NOT NULL,
  name_en    VARCHAR(120) NOT NULL,
  division   ENUM('Barishal','Chattogram','Dhaka','Khulna','Mymensingh','Rajshahi','Rangpur','Sylhet') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_districts_name_en (name_en),
  KEY idx_districts_division (division)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE upazilas (
  id                SMALLINT UNSIGNED NOT NULL,
  district_id       SMALLINT UNSIGNED NOT NULL,
  name_bn           VARCHAR(120) NOT NULL,
  name_en           VARCHAR(120) NOT NULL,
  is_district_sadar TINYINT(1) NOT NULL DEFAULT 0,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_upazilas_district_name (district_id, name_en),
  KEY idx_upazilas_district (district_id),
  CONSTRAINT fk_upazilas_district
    FOREIGN KEY (district_id) REFERENCES districts (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE unions (
  id            MEDIUMINT UNSIGNED NOT NULL,
  upazila_id    SMALLINT UNSIGNED NOT NULL,
  name_bn       VARCHAR(120) NOT NULL,
  name_en       VARCHAR(120) NOT NULL,
  is_pourashava TINYINT(1) NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_unions_upazila_name (upazila_id, name_en),
  KEY idx_unions_upazila (upazila_id),
  CONSTRAINT fk_unions_upazila
    FOREIGN KEY (upazila_id) REFERENCES upazilas (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
