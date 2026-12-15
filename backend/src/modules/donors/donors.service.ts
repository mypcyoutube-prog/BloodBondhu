import { RowDataPacket } from 'mysql2/promise';
import { pool, } from '../../config/db';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { getActiveAssignments, hasAnyAccess } from '../roles/scope.service';

export interface DonorSearchParams {
  blood_group: string;
  district_id: number;
  upazila_id?: number | null;
  union_id?: number | null;
  sadar?: 'district' | 'upazila' | null;
  available: boolean;
  eligible_only: boolean;
  widen: boolean;
  page: number;
  limit: number;
  excludeUserId?: number | null;
}

export interface DonorSearchMeta {
  searched_level: 'union' | 'upazila' | 'district';
  widened: boolean;
  total: number;
  page: number;
  limit: number;
}

interface DonorRow extends RowDataPacket {
  id: number;
  name: string;
  blood_group: string;
  is_verified: number;
  gender: string;
  photo_url: string | null;
  last_donation_date: string | null;
  last_active_at: Date | null;
  union_bn: string | null;
  union_en: string | null;
  upazila_bn: string;
  upazila_en: string;
  district_bn: string;
  district_en: string;
  badge_count: number;
}

const MIN_RESULTS_BEFORE_WIDEN = 5;

function lastActiveLabel(lastActiveAt: Date | null): string {
  if (!lastActiveAt) return 'never_active';
  const days = Math.floor((Date.now() - new Date(lastActiveAt).getTime()) / 86_400_000);
  if (days <= 1) return 'active_today';
  if (days <= 7) return 'active_this_week';
  if (days <= 30) return 'active_this_month';
  return 'inactive';
}

function gapDaysFor(gender: string): number {
  if (gender === 'female' && env.FEMALE_GAP_DAYS) return env.FEMALE_GAP_DAYS;
  return env.DONATION_GAP_DAYS;
}

export async function searchDonors(
  params: DonorSearchParams
): Promise<{ items: Record<string, unknown>[]; meta: DonorSearchMeta }> {
  const levels: Array<'union' | 'upazila' | 'district'> = [];
  if (params.union_id != null) {
    levels.push('union');
    if (params.widen) {
      levels.push('upazila');
      levels.push('district');
    }
  } else if (params.upazila_id != null) {
    levels.push('upazila');
    if (params.widen) levels.push('district');
  } else {
    levels.push('district');
  }

  let level: 'union' | 'upazila' | 'district' = levels[0];
  let result = await runSearch(params, level);
  let widened = false;

  for (let i = 1; i < levels.length && result.total < MIN_RESULTS_BEFORE_WIDEN; i += 1) {
    level = levels[i];
    widened = true;
    result = await runSearch(params, level);
  }

  return {
    items: result.items.map((r) => ({
      id: r.id,
      name: r.name,
      blood_group: r.blood_group,
      photo_url: r.photo_url,
      is_verified: r.is_verified === 1,
      area: {
        union_bn: r.union_bn,
        union_en: r.union_en,
        upazila_bn: r.upazila_bn,
        upazila_en: r.upazila_en,
        district_bn: r.district_bn,
        district_en: r.district_en
      },
      last_active_label: lastActiveLabel(r.last_active_at),
      badge_count: Number(r.badge_count)
    })),
    meta: { searched_level: level, widened, total: result.total, page: params.page, limit: params.limit }
  };
}

async function runSearch(
  params: DonorSearchParams,
  level: 'union' | 'upazila' | 'district'
): Promise<{ items: DonorRow[]; total: number }> {
  const where: string[] = [
    `u.status = 'active'`,
    'u.deleted_at IS NULL',
    'u.consent_donor_listing = 1',
    'u.blood_group = ?'
  ];
  const values: any[] = [params.blood_group];

  if (params.available) {
    where.push('u.is_available = 1');
  }
  if (params.eligible_only) {
    where.push(`(u.last_donation_date IS NULL OR u.last_donation_date <= DATE_SUB(CURDATE(), INTERVAL CASE WHEN u.gender = 'female' THEN ? ELSE ? END DAY))`);
    values.push(env.FEMALE_GAP_DAYS ?? env.DONATION_GAP_DAYS, env.DONATION_GAP_DAYS);
  }
  if (params.excludeUserId != null) {
    where.push('u.id <> ?');
    values.push(params.excludeUserId);
  }

  // Area filter narrows level by level (union -> upazila -> district) for auto-widening.
  if (level === 'union' && params.union_id != null) {
    where.push('u.union_id = ?');
    values.push(params.union_id);
  } else if (level === 'upazila' && params.upazila_id != null) {
    where.push('u.upazila_id = ?');
    values.push(params.upazila_id);
  } else {
    where.push('u.district_id = ?');
    values.push(params.district_id);
  }

  // Sadar toggles restrict the parent area (still inside the chosen district).
  if (params.sadar === 'district') {
    where.push('EXISTS (SELECT 1 FROM upazilas sadar_up WHERE sadar_up.id = u.upazila_id AND sadar_up.is_district_sadar = 1 AND sadar_up.district_id = ?)');
    values.push(params.district_id);
  } else if (params.sadar === 'upazila' && params.upazila_id != null) {
    where.push('EXISTS (SELECT 1 FROM unions sadar_un WHERE sadar_un.id = u.union_id AND sadar_un.is_pourashava = 1 AND sadar_un.upazila_id = ?)');
    values.push(params.upazila_id);
  }

  const whereSql = where.join(' AND ');
  const offset = (params.page - 1) * params.limit;

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM users u WHERE ${whereSql}`,
    values
  );
  const total = Number(countRows[0].total);

  // Uses idx_donor_search (blood_group, district_id, upazila_id, union_id, is_available):
  // equality on blood_group + district_id (+ upazila/union when not widened) keeps the
  // scan on the composite index; sorting happens on the small filtered set.
  const [items] = await pool.execute<DonorRow[]>(
    `SELECT u.id, u.name, u.blood_group, u.is_verified, u.gender, u.photo_url,
            u.last_donation_date, u.last_active_at,
            un.name_bn AS union_bn, un.name_en AS union_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            d.name_bn AS district_bn, d.name_en AS district_en,
            (SELECT COUNT(*) FROM user_badges ub WHERE ub.user_id = u.id) AS badge_count
       FROM users u
       LEFT JOIN unions un ON un.id = u.union_id
       LEFT JOIN upazilas up ON up.id = u.upazila_id
       LEFT JOIN districts d ON d.id = u.district_id
      WHERE ${whereSql}
      ORDER BY (u.union_id = ?) DESC, (u.upazila_id = ?) DESC,
               u.is_verified DESC, u.last_active_at DESC
      LIMIT ? OFFSET ?`,
    [...values, params.union_id ?? -1, params.upazila_id ?? -1, params.limit, offset]
  );

  return { items, total };
}

export interface ContactRevealResult {
  phone: string;
  logged: boolean;
}

export async function revealContact(
  callerId: number | null,
  donorId: number,
  visitorKey: string | null = null
): Promise<ContactRevealResult> {
  if (callerId != null && callerId === donorId) {
    throw new AppError(422, 'own_contact', 'This is your own number');
  }

  const [donorRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, phone, district_id, upazila_id, union_id, status, consent_contact
       FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
    [donorId]
  );
  const donor = donorRows[0];
  if (!donor || donor.status !== 'active') {
    throw new AppError(404, 'not_found', 'Donor does not exist or is not active');
  }

  const isScopeModerator =
    callerId != null &&
    hasAnyAccess(
      await getActiveAssignments(callerId),
      {
        district_id: Number(donor.district_id),
        upazila_id: donor.upazila_id == null ? null : Number(donor.upazila_id),
        union_id: donor.union_id == null ? null : Number(donor.union_id)
      }
    );

  if (!isScopeModerator) {
    if (Number(donor.consent_contact) !== 1) {
      throw new AppError(403, 'contact_not_allowed', 'This donor did not opt in to contact reveals');
    }
    const dailyUsage = callerId != null
      ? 'SELECT COUNT(*) AS c FROM contact_reveals WHERE caller_id = ? AND created_at >= CURDATE()'
      : 'SELECT COUNT(*) AS c FROM contact_reveals WHERE visitor_key = ? AND created_at >= CURDATE()';
    const [countRows] = await pool.execute<RowDataPacket[]>(
      dailyUsage,
      [callerId ?? visitorKey]
    );
    if (Number(countRows[0].c) >= env.MAX_CONTACT_REVEALS_PER_DAY) {
      throw new AppError(429, 'reveal_limit_reached', 'Daily contact reveal limit reached. Try again tomorrow.');
    }
  }

  await pool.execute(
    'INSERT INTO contact_reveals (caller_id, donor_id, visitor_key) VALUES (?, ?, ?)',
    [callerId, donorId, visitorKey]
  );

  return { phone: String(donor.phone), logged: true };
}
