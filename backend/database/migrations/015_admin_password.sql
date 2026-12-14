-- Admin password login (owner only): password_hash stored for accounts that
-- log in with phone + password instead of Firebase OTP. NULL = OTP-only.
ALTER TABLE users
  ADD COLUMN password_hash VARCHAR(255) NULL AFTER phone;
