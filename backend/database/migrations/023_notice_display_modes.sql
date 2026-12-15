-- 023_notice_display_modes.sql — banner (rotating) and ticker (marquee) notices
ALTER TABLE notices
  ADD COLUMN display_mode ENUM('none', 'banner', 'ticker') NOT NULL DEFAULT 'none'
    AFTER is_pinned,
  ADD INDEX idx_notices_display (display_mode, status, expires_at);
