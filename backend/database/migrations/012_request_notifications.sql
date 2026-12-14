-- 012_request_notifications.sql
-- Part 7: dedupe match notifications (a request is never sent twice to the
-- same user) and keep the per-user daily alert budget countable.

CREATE TABLE request_notifications (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  request_id BIGINT UNSIGNED NOT NULL,
  user_id    BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_request_notifications (request_id, user_id),
  KEY idx_request_notifications_user_day (user_id, created_at),
  CONSTRAINT fk_request_notifications_request
    FOREIGN KEY (request_id) REFERENCES blood_requests (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_request_notifications_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
