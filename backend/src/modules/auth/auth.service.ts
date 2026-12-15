import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { verifyFirebaseIdToken } from '../../config/firebase';
import { AppError } from '../../utils/AppError';
import { normalizePhone } from '../../utils/phone';
import { hashPassword, verifyPassword } from '../../utils/password';
import { getSetting } from '../settings/settings.service';
import { getAreaNames } from '../locations/locations.service';
import {
  generateRefreshToken,
  persistRefreshToken,
  revokeAllForUser,
  revokeOthersForUser,
  revokeRefreshToken,
  rotateRefreshToken,
  signAccessToken,
  signLogin2faToken,
  signRegistrationToken,
  verifyLogin2faToken,
  verifyRegistrationToken,
  RoleSnapshot
} from './token.service';
import { ROLE_RANK, type RoleName } from '../roles/roles.constants';
import { RegisterInput } from './auth.schema';

export interface UserRow extends RowDataPacket {
  id: number;
  phone: string;
  email?: string | null;
  name: string;
  blood_group: string;
  gender: string;
  birth_date: Date | string;
  district_id: number;
  upazila_id: number;
  union_id: number | null;
  last_donation_date: Date | string | null;
  is_available: number;
  is_verified: number;
  status: string;
  password_hash?: string | null;
  deleted_at: Date | null;
  created_at: Date;
}

export interface PublicUser {
  id: number;
  phone: string;
  email: string | null;
  name: string;
  blood_group: string;
  gender: string;
  birth_date: string;
  photo_url: string | null;
  address_line: string | null;
  weight_kg: number | null;
  language: 'bn' | 'en';
  status: string;
  district_id: number;
  upazila_id: number;
  union_id: number | null;
  district_bn?: string | null;
  district_en?: string | null;
  upazila_bn?: string | null;
  upazila_en?: string | null;
  union_bn?: string | null;
  union_en?: string | null;
  last_donation_date: string | null;
  is_available: boolean;
  is_verified: boolean;
  roles: RoleSnapshot[];
}

function toPublicUser(user: UserRow, roles: RoleSnapshot[]): PublicUser {
  return {
    id: user.id,
    phone: user.phone,
    email: ('email' in user ? (user.email as string | null) : null) ?? null,
    name: user.name,
    blood_group: user.blood_group,
    gender: user.gender,
    birth_date: typeof user.birth_date === 'string' ? user.birth_date : user.birth_date.toISOString().slice(0, 10),
    photo_url: 'photo_url' in user ? (user.photo_url as string | null) : null,
    address_line: 'address_line' in user ? (user.address_line as string | null) : null,
    weight_kg: 'weight_kg' in user ? (user.weight_kg as number | null) : null,
    language: ('language' in user ? user.language : 'bn') === 'en' ? 'en' : 'bn',
    status: user.status,
    district_id: user.district_id,
    upazila_id: user.upazila_id,
    union_id: user.union_id,
    last_donation_date:
      user.last_donation_date === null
        ? null
        : typeof user.last_donation_date === 'string'
          ? user.last_donation_date
          : user.last_donation_date.toISOString().slice(0, 10),
    is_available: user.is_available === 1,
    is_verified: user.is_verified === 1,
    roles
  };
}

export async function findUserByPhone(phone: string): Promise<UserRow | undefined> {
  const [rows] = await pool.execute<UserRow[]>(
    'SELECT * FROM users WHERE phone = ? AND deleted_at IS NULL LIMIT 1',
    [phone]
  );
  return rows[0];
}

export async function findUserById(id: number): Promise<UserRow | undefined> {
  const [rows] = await pool.execute<UserRow[]>(
    'SELECT * FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [id]
  );
  return rows[0];
}

export async function getActiveRoles(userId: number): Promise<RoleSnapshot[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT role, scope_type, scope_id FROM role_assignments WHERE user_id = ? AND status = 'active'",
    [userId]
  );
  return rows.map((r) => ({ role: r.role, scope_type: r.scope_type, scope_id: r.scope_id, status: 'active' as const }));
}

export function assertLoginAllowed(user: UserRow): void {
  if (user.status === 'suspended') {
    throw new AppError(403, 'account_suspended', 'Your account is suspended. Contact support for help.');
  }
  if (user.status === 'removed') {
    throw new AppError(403, 'account_removed', 'This account has been removed.');
  }
}

async function issueSession(user: UserRow, deviceInfo?: string) {
  const roles = await getActiveRoles(user.id);
  const accessToken = signAccessToken(user.id, roles);
  const { raw, hash } = generateRefreshToken();
  await persistRefreshToken(user.id, hash, deviceInfo);
  return { user: toPublicUser(user, roles), roles, accessToken, refreshToken: raw };
}

export async function sessionForUser(userId: number, deviceInfo?: string) {
  const user = await findUserById(userId);
  if (!user) throw new AppError(401, 'user_not_found', 'User does not exist');
  assertLoginAllowed(user);
  return issueSession(user, deviceInfo);
}

export async function loginWithFirebase(idToken: string, deviceInfo?: string) {
  const phone = await verifyFirebaseIdToken(idToken);
  const user = await findUserByPhone(phone);

  if (!user) {
    return { isNewUser: true as const, registrationToken: signRegistrationToken(phone) };
  }

  assertLoginAllowed(user);
  return { isNewUser: false as const, ...(await issueSession(user, deviceInfo)) };
}

async function assertLocationHierarchy(districtId: number, upazilaId: number, unionId: number | null): Promise<void> {
  const [upazila] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM upazilas WHERE id = ? AND district_id = ? LIMIT 1',
    [upazilaId, districtId]
  );
  if (upazila.length === 0) {
    throw new AppError(422, 'invalid_location', 'The selected upazila does not belong to the selected district');
  }

  if (unionId !== null && unionId !== undefined) {
    const [union] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM unions WHERE id = ? AND upazila_id = ? LIMIT 1',
      [unionId, upazilaId]
    );
    if (union.length === 0) {
      throw new AppError(422, 'invalid_location', 'The selected union does not belong to the selected upazila');
    }
  }
}

export async function register(input: RegisterInput, deviceInfo?: string) {
  let phone: string;
  if (input.registrationToken) {
    phone = normalizePhone(verifyRegistrationToken(input.registrationToken));
  } else {
    const otpEnabled = (await getSetting('otp_enabled')) === 'true';
    if (otpEnabled) {
      throw new AppError(403, 'otp_required', 'Registration requires phone verification. Please verify with OTP.');
    }
    if (!input.phone) {
      throw new AppError(422, 'phone_required', 'A phone number is required to register.');
    }
    if (!input.password) {
      throw new AppError(422, 'password_required', 'A password is required to register without OTP verification.');
    }
    phone = normalizePhone(input.phone);
  }

  const existing = await findUserByPhone(phone);
  if (existing) {
    throw new AppError(409, 'phone_already_registered', 'An account with this phone number already exists. Please sign in.');
  }

  await assertLocationHierarchy(input.district_id, input.upazila_id, input.union_id ?? null);

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO users
      (phone, name, blood_group, gender, birth_date, district_id, upazila_id, union_id,
       last_donation_date, weight_kg, address_line, is_available, status, password_hash,
       consent_privacy, consent_donor_listing, consent_notifications, consent_age18)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
    [
      phone,
      input.name,
      input.blood_group,
      input.gender,
      input.birth_date,
      input.district_id,
      input.upazila_id,
      input.union_id ?? null,
      input.last_donation_date ?? null,
      input.weight_kg ?? null,
      input.address_line ?? null,
      input.is_available ? 1 : 0,
      input.password ? hashPassword(input.password) : null,
      input.consents.privacy ? 1 : 0,
      input.consents.donor_listing ? 1 : 0,
      input.consents.notifications ? 1 : 0,
      input.consents.age18 ? 1 : 0
    ]
  );

  const user = await findUserById(result.insertId);
  if (!user) throw new AppError(500, 'registration_failed', 'User was created but could not be loaded');

  return issueSession(user, deviceInfo);
}

export async function refresh(rawRefreshToken: string, deviceInfo?: string) {
  const { userId, refreshToken: newRaw } = await rotateRefreshToken(rawRefreshToken);
  const session = await sessionForUser(userId, deviceInfo);
  return { ...session, refreshToken: newRaw };
}

export async function logout(rawRefreshToken: string): Promise<void> {
  await revokeRefreshToken(rawRefreshToken);
}

export async function logoutAll(userId: number): Promise<void> {
  await revokeAllForUser(userId);
}

export async function saveFcmToken(userId: number, fcmToken: string): Promise<void> {
  await pool.execute('UPDATE users SET fcm_token = ? WHERE id = ?', [fcmToken, userId]);
}

export async function me(userId: number) {
  const user = await findUserById(userId);
  if (!user) throw new AppError(404, 'user_not_found', 'User does not exist');
  const roles = await getActiveRoles(userId);
  const area = await getAreaNames(user.district_id, user.upazila_id, user.union_id);
  return { ...toPublicUser(user, roles), ...area };
}

export async function devLogin(rawPhone: string, deviceInfo?: string) {
  const phone = normalizePhone(rawPhone);
  const user = await findUserByPhone(phone);
  if (!user) {
    throw new AppError(404, 'user_not_found', 'No user exists with this phone. Seed a user first.');
  }
  assertLoginAllowed(user);
  return issueSession(user, deviceInfo);
}

const LOCKOUT_WINDOW_MINUTES = 15;
const LOCKOUT_MAX_PHONE_FAILURES = 5;
const LOCKOUT_MAX_IP_FAILURES = 20;

async function recordLoginFailure(phone: string | null, ip: string | null): Promise<void> {
  await pool.execute(
    'INSERT INTO login_attempts (phone, ip, success) VALUES (?, ?, 0)',
    [phone, ip]
  );
}

async function clearLoginFailures(phone: string): Promise<void> {
  await pool.execute('DELETE FROM login_attempts WHERE phone = ?', [phone]);
}

async function assertNotLocked(phone: string, ip: string | null): Promise<void> {
  const [phoneRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS n FROM login_attempts
      WHERE success = 0 AND phone = ? AND created_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
    [phone, LOCKOUT_WINDOW_MINUTES]
  );
  if (Number(phoneRows[0]?.n ?? 0) >= LOCKOUT_MAX_PHONE_FAILURES) {
    throw new AppError(
      429,
      'account_locked',
      `Too many failed attempts. Try again in ${LOCKOUT_WINDOW_MINUTES} minutes.`
    );
  }
  if (ip) {
    const [ipRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS n FROM login_attempts
        WHERE success = 0 AND ip = ? AND created_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [ip, LOCKOUT_WINDOW_MINUTES]
    );
    if (Number(ipRows[0]?.n ?? 0) >= LOCKOUT_MAX_IP_FAILURES) {
      throw new AppError(
        429,
        'account_locked',
        `Too many failed attempts from this network. Try again in ${LOCKOUT_WINDOW_MINUTES} minutes.`
      );
    }
  }
}

/*
 * Moderator+ accounts always prove a new device with an OTP second factor,
 * even when the public OTP login is off (spec: "OTP-off cannot be used by
 * moderators"). A device is known when it still has an active refresh token.
 */
async function isKnownDevice(userId: number, deviceInfo?: string): Promise<boolean> {
  if (!deviceInfo) return false;
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS n FROM refresh_tokens WHERE user_id = ? AND device_info = ? AND revoked_at IS NULL AND expires_at > NOW()',
    [userId, deviceInfo]
  );
  return Number(rows[0]?.n ?? 0) > 0;
}

export async function passwordLogin(
  rawPhone: string,
  password: string,
  deviceInfo?: string,
  ip?: string | null
) {
  const phone = normalizePhone(rawPhone);
  await assertNotLocked(phone, ip ?? null);
  const user = await findUserByPhone(phone);
  if (!user || !verifyPassword(password, user.password_hash)) {
    await recordLoginFailure(phone, ip ?? null);
    throw new AppError(401, 'invalid_credentials', 'Phone or password is incorrect.');
  }
  await clearLoginFailures(phone);
  assertLoginAllowed(user);

  const roles = await getActiveRoles(user.id);
  const privileged = roles.some((r) => ROLE_RANK[r.role as RoleName] >= ROLE_RANK.union_mod);
  if (privileged && !(await isKnownDevice(user.id, deviceInfo))) {
    // Lazy import: otp.service depends on this module's helpers.
    const { requestTwoFactorOtp } = await import('./otp.service');
    const twoFactor = await requestTwoFactorOtp({
      id: user.id,
      phone: user.phone,
      email: user.email ?? null
    });
    return {
      otp_required: true as const,
      login_token: signLogin2faToken(user.id),
      ...twoFactor
    };
  }

  return issueSession(user, deviceInfo);
}

export async function verifyLoginTwoFactor(
  loginToken: string,
  code: string,
  deviceInfo?: string
) {
  const userId = verifyLogin2faToken(loginToken);
  const user = await findUserById(userId);
  if (!user) throw new AppError(404, 'user_not_found', 'User does not exist');
  assertLoginAllowed(user);
  const { verifyTwoFactorOtp } = await import('./otp.service');
  return verifyTwoFactorOtp(user.id, user.phone, code, deviceInfo);
}

export const adminLogin = passwordLogin;
export const login = passwordLogin;

/*
 * Change password: requires the current password, keeps the calling device
 * signed in and signs out every other device.
 */
export async function changePassword(
  userId: number,
  currentPassword: string,
  newPassword: string,
  keepRefreshToken?: string
): Promise<{ changed: true }> {
  const user = await findUserById(userId);
  if (!user) throw new AppError(404, 'user_not_found', 'User does not exist');
  if (!user.password_hash || !verifyPassword(currentPassword, user.password_hash)) {
    throw new AppError(401, 'invalid_credentials', 'Current password is incorrect.');
  }
  if (verifyPassword(newPassword, user.password_hash)) {
    throw new AppError(422, 'password_unchanged', 'The new password must be different.');
  }

  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [
    hashPassword(newPassword),
    userId
  ]);

  if (keepRefreshToken) {
    await revokeOthersForUser(userId, keepRefreshToken);
  } else {
    await revokeAllForUser(userId);
  }
  return { changed: true };
}
