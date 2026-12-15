-- Part 13 step 3: admin-editable OTP settings + dashboard OTP stats.
-- Marking a code as used (instead of deleting the row) gives us the data
-- for "sent today / verified today / success rate" without a second table.

ALTER TABLE otp_codes
  ADD COLUMN used_at DATETIME NULL AFTER expires_at;
