-- Part 13 hardening: password reset + login lockout.
-- otp_codes gains a purpose so the same table serves login and reset codes.
-- login_attempts powers per-phone / per-IP lockout after repeated failures.

ALTER TABLE otp_codes
  ADD COLUMN purpose VARCHAR(20) NOT NULL DEFAULT 'login' AFTER phone;

CREATE TABLE IF NOT EXISTS login_attempts (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  phone      VARCHAR(20)     NULL,
  ip         VARCHAR(45)     NULL,
  success    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_attempts_phone (phone, created_at),
  KEY idx_attempts_ip (ip, created_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
