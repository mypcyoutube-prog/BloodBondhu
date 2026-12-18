import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { verifyPassword } from '../../utils/password';
import { normalizePhone } from '../../utils/phone';
import { requestDeletionOtp, verifyDeletionOtp } from '../auth/otp.service';
import { revokeAllForUser } from '../auth/token.service';
import { notifyTemplate } from '../notifications/notify';

/* Localized date for the deletion notice: the push/notification copy tells
   the user until when they can cancel. */
function removesOnDate(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

export interface SelfUserRow extends RowDataPacket {
  id: number;
  phone: string;
  name: string;
  blood_group: string;
  gender: string;
  birth_date: string;
  photo_url: string | null;
  address_line: string | null;
  village_ward: string | null;
  health_notes: string | null;
  exercises_regularly: number | null;
  weight_kg: number | null;
  is_diabetic: number | null;
  is_hypertensive: number | null;
  language: 'bn' | 'en';
  theme: 'system' | 'light' | 'dark';
  push_enabled: number;
  push_prefs: Record<string, boolean> | null;
  district_id: number;
  upazila_id: number;
  union_id: number | null;
  last_donation_date: string | null;
  last_donation_volume_ml: number | null;
  is_available: number;
  is_verified: number;
  status: 'active' | 'suspended' | 'removed' | 'inactive';
  consent_donor_listing: number;
  consent_contact: number;
  consent_notifications: number;
  deletion_requested_at: Date | null;
  created_at: Date;
  has_password: number;
}

const SELF_COLUMNS = `id, phone, name, blood_group, gender, birth_date, photo_url, address_line,
  village_ward, health_notes, exercises_regularly,
  weight_kg, is_diabetic, is_hypertensive, language, theme, push_enabled, push_prefs,
  district_id, upazila_id, union_id,
  last_donation_date, last_donation_volume_ml, is_available, is_verified, status,
  consent_donor_listing, consent_contact,
  consent_notifications, deletion_requested_at, created_at,
  (password_hash IS NOT NULL) AS has_password`;

export async function findSelfUser(userId: number): Promise<SelfUserRow> {
  const [rows] = await pool.execute<SelfUserRow[]>(
    `SELECT ${SELF_COLUMNS} FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
    [userId]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'User does not exist');
  const user = rows[0];
  // MariaDB stores JSON as LONGTEXT: normalize to an object when present.
  if (typeof user.push_prefs === 'string') {
    try {
      user.push_prefs = JSON.parse(user.push_prefs);
    } catch {
      user.push_prefs = null;
    }
  }
  return user;
}

export async function validateLocationHierarchy(
  districtId?: number | null,
  upazilaId?: number | null,
  unionId?: number | null
): Promise<void> {
  if (upazilaId != null) {
    if (districtId == null) {
      throw new AppError(422, 'invalid_location', 'upazila_id requires district_id');
    }
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM upazilas WHERE id = ? AND district_id = ? LIMIT 1',
      [upazilaId, districtId]
    );
    if (rows.length === 0) {
      throw new AppError(422, 'invalid_location', 'Upazila does not belong to the given district');
    }
  }
  if (unionId != null) {
    if (upazilaId == null) {
      throw new AppError(422, 'invalid_location', 'union_id requires upazila_id');
    }
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM unions WHERE id = ? AND upazila_id = ? LIMIT 1',
      [unionId, upazilaId]
    );
    if (rows.length === 0) {
      throw new AppError(422, 'invalid_location', 'Union does not belong to the given upazila');
    }
  }
}

export async function updateProfile(
  userId: number,
  patch: Record<string, unknown>
): Promise<SelfUserRow> {
  await validateLocationHierarchy(
    patch.district_id as number | undefined,
    patch.upazila_id as number | undefined,
    patch.union_id as number | undefined
  );

  if (patch.birth_date) {
    const age = calcAge(String(patch.birth_date));
    if (age < 18) throw new AppError(422, 'underage', 'Donors must be at least 18 years old');
  }

  // Verified donors cannot change their blood group or birth date directly —
  // the verified values are the ones other users rely on (Screen 15 lock).
  const lockedKeys = ['blood_group', 'birth_date'] as const;
  if (lockedKeys.some((k) => patch[k] !== undefined)) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT is_verified, blood_group, birth_date FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    const user = rows[0];
    if (user?.is_verified === 1) {
      const changed = lockedKeys.filter(
        (k) => patch[k] !== undefined && String(patch[k]) !== String(user[k])
      );
      if (changed.length > 0) {
        throw new AppError(
          403,
          'verified_field_locked',
          'Verified blood group and birth date can only be changed by a moderator'
        );
      }
      for (const k of lockedKeys) delete patch[k];
    }
  }

  if (patch.email !== undefined && patch.email !== null) {
    const [taken] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ? AND id <> ? AND deleted_at IS NULL LIMIT 1',
      [String(patch.email), userId]
    );
    if (taken[0]) throw new AppError(422, 'email_taken', 'This email is already in use');
  }

  if (patch.push_prefs !== undefined) {
    patch.push_prefs = patch.push_prefs === null ? null : JSON.stringify(patch.push_prefs);
  }

  const columns = Object.keys(patch).filter((k) => patch[k] !== undefined);
  if (columns.length === 0) return findSelfUser(userId);

  const sets = columns.map((c) => `\`${c}\` = ?`).join(', ');
  const values: any[] = columns.map((c) => {
    const v = patch[c];
    return typeof v === 'boolean' ? (v ? 1 : 0) : v;
  });

  await pool.execute(`UPDATE users SET ${sets} WHERE id = ?`, [...values, userId]);
  return findSelfUser(userId);
}

export function calcAge(birthDate: string): number {
  const dob = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age;
}

export async function requestAccountDeletion(
  userId: number,
  reason?: string,
  password?: string,
  otp?: string
): Promise<{ deletion_requested_at: Date; grace_days: number }> {
  const [rows] = await pool.execute<(SelfUserRow & { password_hash?: string | null })[]>(
    'SELECT id, phone, status, password_hash FROM users WHERE id = ? LIMIT 1',
    [userId]
  );
  const user = rows[0];
  if (!user) throw new AppError(404, 'not_found', 'User does not exist');
  if (user.status === 'removed') {
    throw new AppError(409, 'invalid_state', 'Account is already removed');
  }
  // Confirmation before the 30-day deletion starts, same as the web account
  // page: password when the account has one, otherwise an OTP code to the
  // account's phone/email (accounts created via OTP login have no password).
  if (user.password_hash) {
    if (!password || !verifyPassword(password, user.password_hash)) {
      throw new AppError(401, 'invalid_credentials', 'Current password is incorrect.');
    }
  } else {
    if (!otp) {
      throw new AppError(
        422,
        'otp_required',
        'This account has no password. Request a code and confirm with it.'
      );
    }
    await verifyDeletionOtp(user.phone, otp);
  }

  // Hide from search immediately; the 30-day removal cron (Part 7) finalizes status=removed.
  await pool.execute(
    `UPDATE users SET is_available = 0, consent_donor_listing = 0, consent_contact = 0,
        deletion_requested_at = NOW()
      WHERE id = ?`,
    [userId]
  );

  if (reason) {
    await pool.execute(
      `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details)
       VALUES (?, 'user.deletion_requested', 'user', ?, ?)`,
      [userId, userId, JSON.stringify({ reason })]
    );
  }

  // Push + in-app notice: the 30-day clock is running and how to cancel.
  await notifyTemplate(userId, 'ACCOUNT_DELETE_REQUESTED', {
    date: removesOnDate(30)
  });

  return { deletion_requested_at: new Date(), grace_days: 30 };
}

/*
 * Sends the confirmation code for accounts without a password. Only useful
 * for that case; accounts with a password confirm with the password instead.
 */
export async function sendDeletionOtp(userId: number): Promise<{ sent: true; expires_in: number }> {
  const [rows] = await pool.execute<(SelfUserRow & { password_hash?: string | null })[]>(
    'SELECT id, phone, status, password_hash FROM users WHERE id = ? LIMIT 1',
    [userId]
  );
  const user = rows[0];
  if (!user) throw new AppError(404, 'not_found', 'User does not exist');
  if (user.status === 'removed') {
    throw new AppError(409, 'invalid_state', 'Account is already removed');
  }
  if (user.password_hash) {
    throw new AppError(
      409,
      'password_exists',
      'This account has a password; confirm the deletion with it.'
    );
  }
  return requestDeletionOtp(user.phone);
}

/*
 * Web (no-app) deletion flow: the website has no login, so ownership is
 * proven with an OTP code delivered to the account's phone/email. Works for
 * password accounts too — a verified code is equivalent-strength proof.
 * Unknown phones get the same generic response so accounts cannot be
 * enumerated.
 */
export async function publicRequestDeletion(rawPhone: string): Promise<{ sent: boolean; expires_in?: number }> {
  const phone = normalizePhone(rawPhone);
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, phone, status FROM users WHERE phone = ? AND deleted_at IS NULL LIMIT 1',
    [phone]
  );
  const user = rows[0];
  if (!user) return { sent: true };
  if (user.status === 'removed') return { sent: true };
  try {
    const result = await requestDeletionOtp(phone);
    return { sent: true, expires_in: result.expires_in };
  } catch (err) {
    if (err instanceof AppError && err.code === 'sms_not_configured') {
      // Defined fallback when otp delivery is unavailable: support /
      // admin-assisted deletion via the owner delete-requests queue.
      throw new AppError(
        503,
        'deletion_contact_support',
        'We could not send a verification code. Please request deletion through support — an admin will process it.'
      );
    }
    throw err;
  }
}

export async function publicConfirmDeletion(
  rawPhone: string,
  code: string
): Promise<{ requested: boolean; grace_days: number }> {
  const phone = normalizePhone(rawPhone);
  await verifyDeletionOtp(phone, code);

  const [rows] = await pool.execute<(SelfUserRow & { password_hash?: string | null })[]>(
    'SELECT id, phone, status, password_hash FROM users WHERE phone = ? AND deleted_at IS NULL LIMIT 1',
    [phone]
  );
  const user = rows[0];
  if (!user) throw new AppError(404, 'user_not_found', 'User does not exist');
  if (user.status === 'removed') {
    throw new AppError(409, 'invalid_state', 'Account is already removed');
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE users
        SET is_available = 0, consent_donor_listing = 0, consent_contact = 0,
            deletion_requested_at = NOW()
      WHERE id = ? AND deletion_requested_at IS NULL`,
    [user.id]
  );
  if ((result.affectedRows ?? 0) === 0) {
    // Already pending: treat as success (idempotent confirm).
    return { requested: true, grace_days: 30 };
  }

  await pool.execute(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details)
     VALUES (?, 'user.deletion_requested', 'user', ?, ?)`,
    [user.id, user.id, JSON.stringify({ channel: 'web_otp' })]
  );

  // Push + in-app notice with the cancel instructions.
  await notifyTemplate(user.id, 'ACCOUNT_DELETE_REQUESTED', {
    date: removesOnDate(30)
  });
  return { requested: true, grace_days: 30 };
}

export async function cancelAccountDeletion(userId: number): Promise<void> {
  const [rows] = await pool.execute<(SelfUserRow & { password_hash?: string | null })[]>(
    'SELECT id, phone, status, password_hash FROM users WHERE id = ? LIMIT 1',
    [userId]
  );
  const user = rows[0];
  if (!user) throw new AppError(404, 'not_found', 'User does not exist');
  if (user.status === 'removed') {
    throw new AppError(409, 'invalid_state', 'Account is already removed');
  }
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE users
        SET deletion_requested_at = NULL, is_available = 1
      WHERE id = ? AND deleted_at IS NULL AND deletion_requested_at IS NOT NULL`,
    [userId]
  );
  if ((result.affectedRows ?? 0) === 0) {
    throw new AppError(409, 'no_deletion_pending', 'No account deletion is pending');
  }
}

export interface DonationRow extends RowDataPacket {
  id: number;
  donated_at: string;
  confirmed: number;
  notes: string | null;
  request_id: number | null;
}

export async function listMyDonations(
  userId: number,
  page: number,
  limit: number
): Promise<{ items: DonationRow[]; page: number; limit: number; total: number }> {
  const offset = (page - 1) * limit;
  const [countRows] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS total FROM donations WHERE donor_id = ?',
    [userId]
  );
  const total = Number(countRows[0].total);
  const [items] = await pool.execute<DonationRow[]>(
    'SELECT id, donated_at, confirmed, notes, request_id FROM donations WHERE donor_id = ? ORDER BY donated_at DESC LIMIT ? OFFSET ?',
    [userId, limit, offset]
  );
  return { items, page, limit, total };
}

export interface BadgeView {
  id: number;
  donation_count: number;
  title_bn: string;
  title_en: string;
  earned: boolean;
  awarded_at: string | null;
}

export async function myBadges(userId: number): Promise<{
  badges: BadgeView[];
  donation_count: number;
  next_badge: { donation_count: number; donations_remaining: number } | null;
}> {
  const [countRows] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS c FROM donations WHERE donor_id = ?',
    [userId]
  );
  const donationCount = Number(countRows[0].c);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT b.id, b.donation_count, b.title_bn, b.title_en, ub.awarded_at
       FROM badges b
       LEFT JOIN user_badges ub ON ub.badge_id = b.id AND ub.user_id = ?
      ORDER BY b.donation_count`,
    [userId]
  );

  const badges: BadgeView[] = rows.map((r) => ({
    id: Number(r.id),
    donation_count: Number(r.donation_count),
    title_bn: String(r.title_bn),
    title_en: String(r.title_en),
    earned: r.awarded_at !== null,
    awarded_at: r.awarded_at ? new Date(r.awarded_at).toISOString() : null
  }));

  const next = badges.find((b) => !b.earned);
  return {
    badges,
    donation_count: donationCount,
    next_badge: next
      ? { donation_count: next.donation_count, donations_remaining: next.donation_count - donationCount }
      : null
  };
}

export interface PublicUserRow extends RowDataPacket {
  id: number;
  name: string;
  blood_group: string;
  is_verified: number;
  photo_url: string | null;
  gender: string | null;
  is_available: number;
  last_donation_date: string | null;
  union_bn: string | null;
  union_en: string | null;
  upazila_bn: string;
  upazila_en: string;
  district_bn: string;
  district_en: string;
  badges: number;
}

export async function getPublicUser(targetId: number): Promise<PublicUserRow> {
  const [rows] = await pool.execute<PublicUserRow[]>(
    `SELECT u.id, u.name, u.blood_group, u.is_verified, u.photo_url, u.gender, u.is_available, u.last_donation_date,
            un.name_bn AS union_bn, un.name_en AS union_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            d.name_bn AS district_bn, d.name_en AS district_en,
            (SELECT COUNT(*) FROM user_badges ub WHERE ub.user_id = u.id) AS badges
       FROM users u
       LEFT JOIN unions un ON un.id = u.union_id
       LEFT JOIN upazilas up ON up.id = u.upazila_id
       LEFT JOIN districts d ON d.id = u.district_id
      WHERE u.id = ? AND u.deleted_at IS NULL AND u.status = 'active' LIMIT 1`,
    [targetId]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'User does not exist');
  return rows[0];
}

export function toPublicCard(row: PublicUserRow): Record<string, unknown> {
  const parts = row.name.trim().split(/\s+/);
  const firstName = parts[0] ?? '';
  const lastInitial = parts.length > 1 ? `${parts[parts.length - 1][0]}.` : '';
  return {
    id: row.id,
    name: `${firstName} ${lastInitial}`.trim(),
    blood_group: row.blood_group,
    is_verified: row.is_verified === 1,
    photo_url: row.photo_url,
    gender: row.gender ?? null,
    is_available: row.is_available === 1,
    last_donation_date: row.last_donation_date ?? null,
    area: {
      union_bn: row.union_bn,
      union_en: row.union_en,
      upazila_bn: row.upazila_bn,
      upazila_en: row.upazila_en,
      district_bn: row.district_bn,
      district_en: row.district_en
    },
    badges: Number(row.badges)
  };
}

/* Screen 16: self-deactivation. The account keeps its data but disappears
   from donor search and stops receiving pushes until the user logs in
   again (login reactivates automatically). */
export async function deactivateSelf(userId: number): Promise<void> {
  await pool.execute(
    "UPDATE users SET status = 'inactive', is_available = 0 WHERE id = ? AND status = 'active'",
    [userId]
  );
  await revokeAllForUser(userId);
}

export async function reactivateSelf(userId: number): Promise<boolean> {
  const [result] = await pool.execute<ResultSetHeader>(
    "UPDATE users SET status = 'active' WHERE id = ? AND status = 'inactive'",
    [userId]
  );
  return result.affectedRows > 0;
}
