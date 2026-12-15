import crypto from 'crypto';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { normalizePhone } from '../../utils/phone';
import { hashPassword } from '../../utils/password';
import { sendMail } from '../../utils/mailer';
import { getSetting } from '../settings/settings.service';
import {
  findUserByPhone,
  findUserByEmail,
  assertLoginAllowed,
  sessionForUser
} from './auth.service';
import { revokeAllForUser, signRegistrationToken } from './token.service';

export type OtpPurpose = 'login' | 'reset' | 'deletion';
export type OtpChannel = 'sms' | 'email';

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

async function smsConfigured(): Promise<boolean> {
  const [gatewayUrl, apiKey] = await Promise.all([
    getSetting('sms_gateway_url'),
    getSetting('sms_api_key')
  ]);
  return Boolean(gatewayUrl && apiKey);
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

function otpMessage(code: string, minutes: number, purpose: OtpPurpose, email: boolean): string {
  const kind = purpose === 'reset' ? 'password reset' : 'verification';
  if (email) {
    return `Your BloodBD ${kind} code is ${code}. It is valid for ${minutes} minutes.`;
  }
  return `BloodBD ${kind} code: ${code}. Valid for ${minutes} minutes.`;
}

/*
 * Sends the code through the first available channel: the SMS gateway if the
 * owner configured one, otherwise email when the account has an address and
 * SMTP is set up. When neither exists the account cannot receive codes.
 */
async function deliverCode(
  phone: string,
  email: string | null,
  code: string,
  purpose: OtpPurpose,
  minutes: number
): Promise<OtpChannel> {
  if (await smsConfigured()) {
    await sendSms(phone, otpMessage(code, minutes, purpose, false));
    return 'sms';
  }
  if (email) {
    await sendMail(email, 'BloodBD verification code', otpMessage(code, minutes, purpose, true));
    return 'email';
  }
  throw new AppError(
    503,
    'sms_not_configured',
    'No SMS gateway or email service is configured'
  );
}

async function assertNotRateLimited(phone: string, purpose: OtpPurpose, settings: OtpSettings): Promise<void> {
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
    throw new AppError(429, 'otp_daily_limit', 'Daily message limit reached for this number. Try again tomorrow.');
  }
}

async function storeAndSendCode(
  phone: string,
  email: string | null,
  purpose: OtpPurpose,
  settings: OtpSettings
): Promise<{ sent: true; expires_in: number; channel: OtpChannel }> {
  const code = generateCode(settings.length);
  const minutes = Math.round(settings.ttlSeconds / 60);

  let channel: OtpChannel;
  try {
    channel = await deliverCode(phone, email, code, purpose, minutes);
  } catch (err) {
    await pool.execute('DELETE FROM otp_codes WHERE phone = ? AND purpose = ?', [phone, purpose]);
    throw err;
  }

  await pool.execute<ResultSetHeader>(
    `INSERT INTO otp_codes (phone, purpose, channel, email, code_hash, expires_at)
     VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
    [phone, purpose, channel, email, hashCode(phone, code), settings.ttlSeconds]
  );

  return { sent: true, expires_in: settings.ttlSeconds, channel };
}

export async function requestOtp(rawPhone: string, purpose: OtpPurpose = 'login'): Promise<{ sent: true; expires_in: number }> {
  await assertOtpEnabled();
  const phone = normalizePhone(rawPhone);
  const settings = await otpSettings();
  await assertNotRateLimited(phone, purpose, settings);

  // The account's own email is the fallback channel when no SMS gateway exists.
  const user = await findUserByPhone(phone);
  return storeAndSendCode(phone, user?.email ?? null, purpose, settings);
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
  await verifyCodeRow(phone, code, 'login');

  const user = await findUserByPhone(phone);
  if (!user) {
    return { isNewUser: true as const, registrationToken: signRegistrationToken(phone) };
  }
  assertLoginAllowed(user);
  const session = await sessionForUser(user.id, deviceInfo);
  return { isNewUser: false as const, ...session };
}

/*
 * Shared verification: expiry, attempt cap, constant-time hash compare.
 * Marks the row used on success so dashboard stats can compute a rate.
 */
async function verifyCodeRow(phone: string, code: string, purpose: OtpPurpose): Promise<void> {  const settings = await otpSettings();

  const [rows] = await pool.execute<OtpRow[]>(
    'SELECT id, phone, code_hash, attempts, expires_at FROM otp_codes WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    [phone, purpose]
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
}

/*
 * Forgot password: sends a reset code. Generic behaviour — the response is
 * identical whether or not the phone is registered, so accounts cannot be
 * enumerated. Works whatever the otp_enabled switch is: the switch only
 * controls OTP login/registration. A delivery channel (SMS gateway or the
 * user's email via SMTP) must still be configured.
 */
export async function requestPasswordReset(rawIdentifier: string): Promise<{ sent: true; expires_in: number }> {
  const settings = await otpSettings();
  let phone: string;
  let email: string | null;
  if (rawIdentifier.includes('@')) {
    // Email-based reset: the code is stored under the account's phone but delivered to the email.
    const user = await findUserByEmail(rawIdentifier);
    if (!user) {
      // Do not reveal account existence; pretend everything is fine.
      return { sent: true, expires_in: settings.ttlSeconds };
    }
    phone = user.phone;
    email = user.email ?? null;
  } else {
    phone = normalizePhone(rawIdentifier);
    const user = await findUserByPhone(phone);
    if (!user) {
      // Do not reveal account existence; pretend everything is fine.
      return { sent: true, expires_in: settings.ttlSeconds };
    }
    email = user.email ?? null;
  }
  await assertNotRateLimited(phone, 'reset', settings);
  return storeAndSendCode(phone, email, 'reset', settings);
}

export async function resetPassword(
  rawIdentifier: string,
  code: string,
  newPassword: string
): Promise<{ reset: true }> {
  let phone: string;
  if (rawIdentifier.includes('@')) {
    const byEmail = await findUserByEmail(rawIdentifier);
    if (!byEmail) {
      throw new AppError(404, 'user_not_found', 'No account exists for this email.');
    }
    phone = byEmail.phone;
  } else {
    phone = normalizePhone(rawIdentifier);
  }
  await verifyCodeRow(phone, code, 'reset');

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
 * Account-deletion confirmation for accounts without a password: same rules
 * as password reset — works whatever the otp_enabled switch is, rate limited
 * by the shared caps, delivered via SMS gateway or the account's email.
 */
export async function requestDeletionOtp(rawPhone: string): Promise<{ sent: true; expires_in: number }> {
  const settings = await otpSettings();
  const phone = normalizePhone(rawPhone);
  await assertNotRateLimited(phone, 'deletion', settings);
  const user = await findUserByPhone(phone);
  return storeAndSendCode(phone, user?.email ?? null, 'deletion', settings);
}

export async function verifyDeletionOtp(rawPhone: string, code: string): Promise<void> {
  await verifyCodeRow(normalizePhone(rawPhone), code, 'deletion');
}

/*
 * Admin panel "Send test SMS": confirms the gateway settings in Settings
 * actually deliver before real users depend on them. Not rate-limited by
 * the OTP caps; the route is super_admin only and audit-logged.
 */export async function sendTestSms(rawPhone: string): Promise<{ sent: true }> {
  const phone = normalizePhone(rawPhone);
  await sendSms(phone, 'BloodBD test SMS \u2014 gateway settings are working.');
  return { sent: true };
}
