-- 011_contact_reveals.sql
-- Part 5: phone reveal audit + user privacy/lifecycle columns.

-- Donors must opt in to contact reveals; deletion needs a grace-period marker;
-- suspensions need an actor so only the same or a higher role can reverse.
ALTER TABLE users
  ADD COLUMN consent_contact TINYINT(1) NOT NULL DEFAULT 1 AFTER consent_age18,
  ADD COLUMN deletion_requested_at DATETIME NULL AFTER deleted_at,
  ADD COLUMN suspended_by BIGINT UNSIGNED NULL AFTER suspended_reason,
  ADD COLUMN is_diabetic TINYINT(1) NULL AFTER weight_kg,
  ADD COLUMN is_hypertensive TINYINT(1) NULL AFTER is_diabetic;

-- Every phone reveal is logged here. The daily cap (MAX_CONTACT_REVEALS_PER_DAY)
-- is counted per caller per calendar day via idx_contact_reveals_caller.
CREATE TABLE contact_reveals (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  caller_id   BIGINT UNSIGNED NOT NULL,
  donor_id    BIGINT UNSIGNED NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_contact_reveals_caller (caller_id, created_at),
  KEY idx_contact_reveals_donor (donor_id),
  CONSTRAINT fk_contact_reveals_caller
    FOREIGN KEY (caller_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_contact_reveals_donor
    FOREIGN KEY (donor_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
