import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { notifyTemplate } from '../notifications/notify';
import { COMPATIBLE_DONORS, BloodGroup } from './requests.constants';

export interface RequestRow extends RowDataPacket {
  id: number;
  requester_id: number;
  patient_name: string | null;
  blood_group: string;
  bags_needed: number;
  hospital_id: number | null;
  hospital_name: string;
  district_id: number;
  upazila_id: number;
  union_id: number | null;
  contact_phone: string;
  note: string | null;
  is_urgent: number;
  needed_by: Date;
  status: 'active' | 'hidden' | 'delete_requested' | 'deleted' | 'fulfilled' | 'closed';
  escalated_level: 'union' | 'upazila' | 'district';
  deleted_at: Date | null;
}

/*
 * Pick donors for a fresh request: active + available + consented + eligible,
 * same blood group (or compatible groups when COMPATIBLE_MATCH=true), ranked
 * same union -> same upazila -> (urgent only) whole district. Non-urgent
 * requests stay inside the upazila; urgent ones widen to the district at once.
 * Dedupe + daily quiet limit are enforced against request_notifications.
 */
export async function notifyMatchingDonors(request: RequestRow): Promise<void> {
  try {
    const groups = [request.blood_group];
    if (env.COMPATIBLE_MATCH === 'true') {
      const accepted = COMPATIBLE_DONORS[request.blood_group as BloodGroup] ?? [];
      for (const g of accepted) if (!groups.includes(g)) groups.push(g);
    }

    const tiers: string[] = [];
    const tierParams: unknown[] = [];
    if (request.union_id != null) {
      tiers.push('WHEN u.union_id = ? THEN 0');
      tierParams.push(request.union_id);
    }
    tiers.push('WHEN u.upazila_id = ? THEN 1');
    tierParams.push(request.upazila_id);
    if (request.is_urgent) {
      tiers.push('WHEN u.district_id = ? THEN 2');
      tierParams.push(request.district_id);
    }

    const scope: string[] = ['u.upazila_id = ?'];
    const scopeParams: unknown[] = [request.upazila_id];
    if (request.is_urgent) {
      scope.push('u.district_id = ?');
      scopeParams.push(request.district_id);
    } else if (request.union_id != null) {
      scope.push('u.union_id = ?');
      scopeParams.push(request.union_id);
    }

    const femaleGap = env.FEMALE_GAP_DAYS ?? null;
    const gapClause =
      femaleGap !== null
        ? `(u.last_donation_date IS NULL OR u.last_donation_date <= DATE_SUB(CURDATE(), INTERVAL CASE WHEN u.gender = 'female' THEN ? ELSE ? END DAY))`
        : '(u.last_donation_date IS NULL OR u.last_donation_date <= DATE_SUB(CURDATE(), INTERVAL ? DAY))';
    const gapParams = femaleGap !== null ? [femaleGap, env.DONATION_GAP_DAYS] : [env.DONATION_GAP_DAYS];

    const groupPh = groups.map(() => '?').join(',');

    const sql = `
      SELECT u.id, u.language, d.name_bn AS district_name_bn
        FROM users u
        JOIN districts d ON d.id = u.district_id
       WHERE u.status = 'active'
         AND u.is_available = 1
         AND u.consent_notifications = 1
         AND u.id <> ?
         AND u.blood_group IN (${groupPh})
         AND ${gapClause}
         AND u.deleted_at IS NULL
         AND (${scope.join(' OR ')})
         AND NOT EXISTS (
               SELECT 1 FROM request_notifications rn
                WHERE rn.request_id = ? AND rn.user_id = u.id)
         AND (
               SELECT COUNT(*) FROM request_notifications rn2
                WHERE rn2.user_id = u.id AND rn2.created_at >= CURDATE()
             ) < ?
       ORDER BY CASE ${tiers.join(' ')} ELSE 2 END,
                u.is_verified DESC, u.last_active_at DESC
       LIMIT ${Number(env.MAX_MATCH_NOTIFY)}`;

    const params = [
      request.requester_id,
      ...groups,
      ...gapParams,
      ...scopeParams,
      request.id,
      env.QUIET_ALERTS_PER_DAY,
      ...tierParams
    ];

    const [donors] = await pool.query<RowDataPacket[]>(sql, params);
    if (donors.length === 0) return;

    const userIds = donors.map((d) => Number(d.id));
    await pool.query<ResultSetHeader>(
      `INSERT IGNORE INTO request_notifications (request_id, user_id) VALUES ${userIds
        .map(() => '(?, ?)')
        .join(',')}`,
      userIds.flatMap((id) => [request.id, id])
    );

    await notifyTemplate(
      userIds,
      'BLOOD_REQUEST_MATCH',
      {
        district: String(donors[0].district_name_bn ?? ''),
        blood_group: request.blood_group,
        bags: request.bags_needed
      },
      'request',
      request.id
    );
  } catch (err) {
    // Matching is best-effort; a failure must never break request creation.
    console.error('notifyMatchingDonors failed', err);
  }
}

/** Notify in-scope moderators (union -> upazila -> district level) about a new request. */
export async function notifyAreaModerators(request: RequestRow, requestId: number): Promise<void> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (request.union_id != null) {
    conditions.push("(ra.scope_type = 'union' AND ra.scope_id = ?)");
    params.push(request.union_id);
  }
  conditions.push("(ra.scope_type = 'upazila' AND ra.scope_id = ?)");
  params.push(request.upazila_id);
  conditions.push("(ra.scope_type = 'district' AND ra.scope_id = ?)");
  params.push(request.district_id);

  const [mods] = await pool.execute<RowDataPacket[]>(
    `SELECT DISTINCT ra.user_id FROM role_assignments ra
      WHERE ra.status = 'active' AND (${conditions.join(' OR ')})`,
    params as any[]
  );
  const userIds = mods.map((m) => Number(m.user_id));
  if (userIds.length === 0) return;

  await notifyTemplate(
    userIds,
    'BLOOD_REQUEST_MATCH',
    { district: request.hospital_name ?? '', blood_group: request.blood_group, bags: request.bags_needed },
    'request',
    requestId
  );
}
