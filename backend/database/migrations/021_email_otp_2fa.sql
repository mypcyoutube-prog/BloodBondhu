-- Final part: email channel for OTP (password reset + 2FA) and the
-- 2FA requirement for moderators on new devices.
-- users.email is optional; a user sets it in their profile. Unique so one
-- mailbox cannot be tied to two accounts.

ALTER TABLE users
  ADD COLUMN email VARCHAR(255) NULL AFTER phone,
  ADD UNIQUE KEY uq_users_email (email);

ALTER TABLE otp_codes
  ADD COLUMN channel VARCHAR(10) NOT NULL DEFAULT 'sms' AFTER purpose,
  ADD COLUMN email VARCHAR(255) NULL AFTER channel;
