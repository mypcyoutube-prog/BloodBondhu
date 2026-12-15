import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { RowDataPacket } from 'mysql2/promise';
import { env } from '../../config/env';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';

export interface RoleSnapshot {
  role: string;
  scope_type: 'country' | 'district' | 'upazila' | 'union';
  scope_id: number | null;
}

export interface AccessTokenPayload {
  sub: number;
  typ: 'access';
  roles: RoleSnapshot[];
}

export interface RefreshTokenRow extends RowDataPacket {
  id: number;
  user_id: number;
  expires_at: Date | string;
  revoked_at: Date | string | null;
}

export function signAccessToken(userId: number, roles: RoleSnapshot[]): string {
  const payload = { sub: userId, roles, typ: 'access' as const };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TTL as SignOptions['expiresIn'],
    issuer: 'bloodbd'
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as unknown as AccessTokenPayload;
}

export function signRegistrationToken(phone: string): string {
  return jwt.sign({ phone, typ: 'registration' }, env.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
    issuer: 'bloodbd'
  });
}

export function verifyRegistrationToken(token: string): string {
  let decoded: unknown;
  try {
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch {
    throw new AppError(401, 'invalid_registration_token', 'Registration token is invalid or expired. Please sign in again.');
  }
  const payload = decoded as { phone?: string; typ?: string };
  if (payload.typ !== 'registration' || !payload.phone) {
    throw new AppError(401, 'invalid_registration_token', 'Registration token is invalid or expired. Please sign in again.');
  }
  return payload.phone;
}

/*
 * Short-lived marker proving the password step of a login succeeded and only
 * the 2FA code step is missing (moderator+ on a new device).
 */
export function signLogin2faToken(userId: number): string {
  return jwt.sign({ sub: userId, typ: 'login2fa' }, env.JWT_ACCESS_SECRET, {
    expiresIn: '10m',
    issuer: 'bloodbd'
  });
}

export function verifyLogin2faToken(token: string): number {
  let decoded: unknown;
  try {
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch {
    throw new AppError(401, 'invalid_login_token', 'Login session expired. Please sign in again.');
  }
  const payload = decoded as { sub?: unknown; typ?: string };
  const userId = Number(payload.sub);
  if (payload.typ !== 'login2fa' || !Number.isInteger(userId) || userId <= 0) {
    throw new AppError(401, 'invalid_login_token', 'Login session expired. Please sign in again.');
  }
  return userId;
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function generateRefreshToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(64).toString('base64url');
  return { raw, hash: hashToken(raw) };
}

function parseDurationMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) return 30 * 24 * 60 * 60 * 1000;
  const n = Number(match[1]);
  const unit: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return n * unit[match[2]];
}

export function refreshExpiryDate(): Date {
  return new Date(Date.now() + parseDurationMs(env.REFRESH_TTL));
}

export async function persistRefreshToken(userId: number, tokenHash: string, deviceInfo?: string): Promise<void> {
  await pool.execute(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at, device_info) VALUES (?, ?, ?, ?)',
    [userId, tokenHash, refreshExpiryDate(), deviceInfo ?? null]
  );
}

export async function rotateRefreshToken(raw: string): Promise<{ userId: number; refreshToken: string }> {
  const hash = hashToken(raw);
  const [rows] = await pool.execute<RefreshTokenRow[]>(
    'SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = ? LIMIT 1',
    [hash]
  );
  const row = rows[0];

  if (!row) {
    throw new AppError(401, 'invalid_refresh_token', 'Refresh token is invalid');
  }

  if (row.revoked_at) {
    await pool.execute('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ?', [row.user_id]);
    throw new AppError(401, 'refresh_token_reuse', 'Refresh token reuse detected. All sessions have been revoked.');
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw new AppError(401, 'refresh_token_expired', 'Refresh token has expired. Please sign in again.');
  }

  await pool.execute('UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?', [row.id]);
  const { raw: newRaw, hash: newHash } = generateRefreshToken();
  await persistRefreshToken(row.user_id, newHash);
  return { userId: row.user_id, refreshToken: newRaw };
}

export async function revokeRefreshToken(raw: string): Promise<void> {
  await pool.execute('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL', [
    hashToken(raw)
  ]);
}

export async function revokeAllForUser(userId: number): Promise<void> {
  await pool.execute('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [userId]);
}

/// Revokes every active session of the user except the given refresh token
/// (used by change-password: the current device stays signed in).
export async function revokeOthersForUser(userId: number, keepRawToken: string): Promise<void> {
  const keepHash = hashToken(keepRawToken);
  await pool.execute(
    'UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL AND token_hash <> ?',
    [userId, keepHash]
  );
}

