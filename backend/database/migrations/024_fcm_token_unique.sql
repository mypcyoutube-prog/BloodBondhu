-- 024_fcm_token_unique.sql
-- One user per FCM token: a device belongs to a single account. When a
-- token is registered for a new user, the service clears it from any
-- previous owner first; the unique index below is the hard guard (MySQL
-- unique keys allow many NULLs, so users without a device stay valid).

UPDATE users u1
  JOIN users u2
    ON u1.fcm_token = u2.fcm_token
   AND u1.id < u2.id
   AND u1.fcm_token IS NOT NULL
  SET u1.fcm_token = NULL;

ALTER TABLE users
  ADD UNIQUE KEY uq_one_user_per_fcm_token (fcm_token);
