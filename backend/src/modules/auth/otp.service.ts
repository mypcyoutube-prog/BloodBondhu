import crypto from 'crypto';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { normalizePhone } from '../../utils/phone';
import { getSetting } from '../settings/settings.service';
import {
  findUserByPhone,
  assertLoginAllowed,
  sessionForUser
} from './auth.service';
import { signRegistrationToken } from './token.service';

const OTP_TTL_SECONDS = 300;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_WINDOW_MINUTES = 10;
const OTP_RESEND_LIMIT = 3;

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

function generateCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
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

export async function requestOtp(rawPhone: string): Promise<{ sent: true; expires_in: number }> {
  await assertOtpEnabled();
  const phone = normalizePhone(rawPhone);

  const [recent] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM otp_codes
     WHERE phone = ? AND created_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
    [phone, OTP_RESEND_WINDOW_MINUTES]
  );
  if (Number(recent[0]?.n ?? 0) >= OTP_RESEND_LIMIT) {
    throw new AppError(429, 'otp_too_many_requests', 'Too many OTP requests. Try again later.');
  }

  const code = generateCode();
  await pool.execute<ResultSetHeader>(
    'DELETE FROM otp_codes WHERE phone = ?',
    [phone]
  );
  await pool.execute<ResultSetHeader>(
    `INSERT INTO otp_codes (phone, code_hash, expires_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
    [phone, hashCode(phone, code), OTP_TTL_SECONDS]
  );

  try {
    await sendSms(phone, `BloodBD verification code: ${code}. Valid for 5 minutes.`);
  } catch (err) {
    await pool.execute('DELETE FROM otp_codes WHERE phone = ?', [phone]);
    throw err;
  }

  return { sent: true, expires_in: OTP_TTL_SECONDS };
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

  const [rows] = await pool.execute<OtpRow[]>(
    'SELECT id, phone, code_hash, attempts, expires_at FROM otp_codes WHERE phone = ? ORDER BY id DESC LIMIT 1',
    [phone]
  );
  const row = rows[0];
  if (!row || new Date(row.expires_at).getTime() < Date.now()) {
    throw new AppError(401, 'otp_expired', 'Verification code expired. Request a new one.');
  }
  if (row.attempts >= OTP_MAX_ATTEMPTS) {
    await pool.execute('DELETE FROM otp_codes WHERE id = ?', [row.id]);
    throw new AppError(401, 'otp_expired', 'Too many wrong attempts. Request a new code.');
  }

  const stored = Buffer.from(row.code_hash, 'hex');
  const given = Buffer.from(hashCode(phone, code), 'hex');
  if (stored.length !== given.length || !crypto.timingSafeEqual(stored, given)) {
    await pool.execute('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [row.id]);
    throw new AppError(401, 'otp_invalid', 'Wrong verification code.');
  }

  await pool.execute('DELETE FROM otp_codes WHERE phone = ?', [phone]);

  const user = await findUserByPhone(phone);
  if (!user) {
    return { isNewUser: true as const, registrationToken: signRegistrationToken(phone) };
  }
  assertLoginAllowed(user);
  const session = await sessionForUser(user.id, deviceInfo);
  return { isNewUser: false as const, ...session };
}
