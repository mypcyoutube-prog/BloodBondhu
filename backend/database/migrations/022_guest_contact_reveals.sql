-- 022_guest_contact_reveals.sql
-- Guests (not logged in) can reveal donor phone numbers too.
-- caller_id becomes nullable; guest reveals are tracked per visitor (hashed IP)
-- with the same daily cap as logged-in callers.

ALTER TABLE contact_reveals
  MODIFY caller_id BIGINT UNSIGNED NULL,
  ADD COLUMN visitor_key VARCHAR(64) NULL AFTER caller_id,
  ADD KEY idx_contact_reveals_visitor (visitor_key, created_at);
