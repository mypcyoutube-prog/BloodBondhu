-- Part 11: runtime-editable settings (super_admin only via API).
-- Values here OVERRIDE the env defaults read by services; env stays the
-- fallback so a missing row never breaks anything.
CREATE TABLE IF NOT EXISTS app_settings (
  setting_key   VARCHAR(64)     NOT NULL,
  setting_value VARCHAR(255)    NOT NULL,
  updated_by    BIGINT UNSIGNED NULL,
  updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
                                ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key),
  CONSTRAINT fk_app_settings_user
    FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
