import crypto from 'crypto';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { normalizePhone } from '../../utils/phone';
import { hashPassword } from '../../utils/password';
import { getSetting } from '../settings/settings.service';
import {
  findUserByPhone,
  assertLoginAllowed,
  sessionForUser
} from './auth.service';
import { revokeAllForUser, signRegistrationToken } from './token.service';

type OtpSettings = {
  length: number;
  ttlSeconds: number;
  cooldownSeconds: number;
  maxAttempts: number;
  dailyLimit: number;
};

async function otpSettings(): Promise<OtpSettings> {
  const [length, expiryMinutes, cooldownSeconds, maxAttempts, dailyLimit] = await Promise.all([
    getSetting('otp_length'),
    getSetting('otp_expiry_minutes'),
    getSetting('resend_cooldown_seconds'),
    getSetting('max_verify_attempts'),
    getSetting('daily_sms_limit_per_phone')
  ]);
  return {
    length: Number(length) || 6,
    ttlSeconds: (Number(expiryMinutes) || 5) * 60,
    cooldownSeconds: Number(cooldownSeconds) || 60,
    maxAttempts: Number(maxAttempts) || 5,
    dailyLimit: Number(dailyLimit) || 10
  };
}

type OtpRow = RowDataPacket & {
  id: number;
  phone: string;
  code_hash: string;
  attempts: number;
  expires_at: Date;
};

function hashCode(phone: string, code: string): string {
  return crypto.createHash('sha256').update(`${phone}:${code}`).digest('hex');
}

function generateCode(length: number): string {
  const max = 10 ** length;
  return String(crypto.randomInt(0, max)).padStart(length, '0');
}

async function assertOtpEnabled(): Promise<void> {
  const enabled = await getSetting('otp_enabled');
  if (enabled !== 'true') {
    throw new AppError(403, 'otp_disabled', 'OTP login is currently disabled');
  }
}

async function sendSms(phone: string, message: string): Promise<void> {
  const [gatewayUrl, apiKey, senderId] = await Promise.all([
    getSetting('sms_gateway_url'),
    getSetting('sms_api_key'),
    getSetting('sms_sender_id')
  ]);
  if (!gatewayUrl || !apiKey) {
    throw new AppError(503, 'sms_not_configured', 'SMS gateway is not configured');
  }
  const url = gatewayUrl
    .replaceAll('{api_key}', encodeURIComponent(apiKey))
    .replaceAll('{sender}', encodeURIComponent(senderId))
    .replaceAll('{number}', encodeURIComponent(phone.replace(/^\+/, '')))
    .replaceAll('{message}', encodeURIComponent(message));

  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new AppError(502, 'sms_send_failed', 'Failed to reach the SMS gateway');
  }
  if (!res.ok) {
    throw new AppError(502, 'sms_send_failed', 'SMS gateway rejected the request');
  }
}

export async function requestOtp(rawPhone: string, purpose: 'login' | 'reset' = 'login'): Promise<{ sent: true; expires_in: number }> {
  await assertOtpEnabled();
  const phone = normalizePhone(rawPhone);
  const settings = await otpSettings();

  // Housekeeping: rows older than a day (used or expired) are no longer
  // needed for cooldowns, caps or stats.
  await pool.execute(
    'DELETE FROM otp_codes WHERE created_at < DATE_SUB(NOW(), INTERVAL 1 DAY)'
  );

  const [recent] = await pool.execute<RowDataPacket[]>(
    `SELECT TIMESTAMPDIFF(SECOND, created_at, NOW()) AS age
       FROM otp_codes WHERE phone = ? AND purpose = ?
      ORDER BY id DESC LIMIT 1`,
    [phone, purpose]
  );
  const age = Number(recent[0]?.age ?? Infinity);
  if (age < settings.cooldownSeconds) {
    throw new AppError(429, 'otp_cooldown', 'Please wait before requesting another code');
  }

  const [today] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM otp_codes
     WHERE phone = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
    [phone]
  );
  if (Number(today[0]?.n ?? 0) >= settings.dailyLimit) {
    throw new AppError(429, 'otp_daily_limit', 'Daily SMS limit reached for this number. Try again tomorrow.');
  }

  const code = generateCode(settings.length);
  await pool.execute<ResultSetHeader>(
    'DELETE FROM otp_codes WHERE phone = ? AND purpose = ?',
    [phone, purpose]
  );
  await pool.execute<ResultSetHeader>(
    `INSERT INTO otp_codes (phone, purpose, code_hash, expires_at)
     VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
    [phone, purpose, hashCode(phone, code), settings.ttlSeconds]
  );

  try {
    const minutes = Math.round(settings.ttlSeconds / 60);
    const text = purpose === 'reset'
      ? `BloodBD password reset code: ${code}. Valid for ${minutes} minutes.`
      : `BloodBD verification code: ${code}. Valid for ${minutes} minutes.`;
    await sendSms(phone, text);
  } catch (err) {
    await pool.execute('DELETE FROM otp_codes WHERE phone = ? AND purpose = ?', [phone, purpose]);
    throw err;
  }

  return { sent: true, expires_in: settings.ttlSeconds };
}

export async function verifyOtp(
  rawPhone: string,
  code: string,
  deviceInfo?: string
): Promise<
  | { isNewUser: true; registrationToken: string }
  | { isNewUser: false; user: unknown; roles: unknown; accessToken: string; refreshToken: string }
> {
  await assertOtpEnabled();
  const phone = normalizePhone(rawPhone);
  const settings = await otpSettings();

  const [rows] = await pool.execute<OtpRow[]>(
    'SELECT id, phone, code_hash, attempts, expires_at FROM otp_codes WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    [phone, 'login']
  );
  const row = rows[0];
  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    throw new AppError(401, 'otp_expired', 'Verification code expired. Request a new one.');
  }
  if (row.attempts >= settings.maxAttempts) {
    await pool.execute('DELETE FROM otp_codes WHERE id = ?', [row.id]);
    throw new AppError(401, 'otp_expired', 'Too many wrong attempts. Request a new code.');
  }

  const stored = Buffer.from(row.code_hash, 'hex');
  const given = Buffer.from(hashCode(phone, code), 'hex');
  if (stored.length !== given.length || !crypto.timingSafeEqual(stored, given)) {
    await pool.execute('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [row.id]);
    throw new AppError(401, 'otp_invalid', 'Wrong verification code.');
  }

  await pool.execute('UPDATE otp_codes SET used_at = NOW() WHERE id = ?', [row.id]);

  const user = await findUserByPhone(phone);
  if (!user) {
    return { isNewUser: true as const, registrationToken: signRegistrationToken(phone) };
  }
  assertLoginAllowed(user);
  const session = await sessionForUser(user.id, deviceInfo);
  return { isNewUser: false as const, ...session };
}

/*
 * Forgot password: sends a reset code. Generic behaviour — the response is
 * identical whether or not the phone is registered, so accounts cannot be
 * enumerated. Requires otp_enabled; when it is off the client shows a
 * "contact support" message and super_admin can set a temporary password.
 */
export async function requestPasswordReset(rawPhone: string): Promise<{ sent: true; expires_in: number }> {
  await assertOtpEnabled();
  const phone = normalizePhone(rawPhone);
  const user = await findUserByPhone(phone);
  if (!user) {
    // Do not reveal account existence; pretend everything is fine.
    const { ttlSeconds } = await otpSettings();
    return { sent: true, expires_in: ttlSeconds };
  }
  return requestOtp(phone, 'reset');
}

export async function resetPassword(
  rawPhone: string,
  code: string,
  newPassword: string
): Promise<{ reset: true }> {
  await assertOtpEnabled();
  const phone = normalizePhone(rawPhone);
  const settings = await otpSettings();

  const [rows] = await pool.execute<OtpRow[]>(
    'SELECT id, phone, code_hash, attempts, expires_at FROM otp_codes WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    [phone, 'reset']
  );
  const row = rows[0];
  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    throw new AppError(401, 'otp_expired', 'Reset code expired. Request a new one.');
  }
  if (row.attempts >= settings.maxAttempts) {
    await pool.execute('DELETE FROM otp_codes WHERE id = ?', [row.id]);
    throw new AppError(401, 'otp_expired', 'Too many wrong attempts. Request a new code.');
  }

  const stored = Buffer.from(row.code_hash, 'hex');
  const given = Buffer.from(hashCode(phone, code), 'hex');
  if (stored.length !== given.length || !crypto.timingSafeEqual(stored, given)) {
    await pool.execute('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [row.id]);
    throw new AppError(401, 'otp_invalid', 'Wrong reset code.');
  }

  await pool.execute('UPDATE otp_codes SET used_at = NOW() WHERE id = ?', [row.id]);

  const user = await findUserByPhone(phone);
  if (!user) {
    throw new AppError(404, 'user_not_found', 'No account exists for this phone.');
  }
  assertLoginAllowed(user);

  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [
    hashPassword(newPassword),
    user.id
  ]);
  // The password changed: every signed-in device must log in again.
  await revokeAllForUser(user.id);
  return { reset: true };
}

/*
 * Admin panel "Send test SMS": confirms the gateway settings in Settings
 * actually deliver before real users depend on them. Not rate-limited by
 * the OTP caps; the route is super_admin only and audit-logged.
 */
export async function sendTestSms(rawPhone: string): Promise<{ sent: true }> {
  const phone = normalizePhone(rawPhone);
  await sendSms(phone, 'BloodBD test SMS \u2014 gateway settings are working.');
  return { sent: true };
}
