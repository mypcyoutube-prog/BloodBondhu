import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { Assignment } from '../roles/roles.constants';
import { applyScopeFilter } from '../roles/scope.service';
import { cacheGet, cacheSet } from '../../utils/cache';
import { getSetting } from '../settings/settings.service';

const ADMIN_TTL_MS = 5 * 60_000;
const PUBLIC_TTL_MS = 10 * 60_000;

function scopeKey(assignments: Assignment[]): string {
  return JSON.stringify(
    [...assignments].sort((a, b) => a.scope_type.localeCompare(b.scope_type) || (a.scope_id ?? 0) - (b.scope_id ?? 0))
  );
}

export async function overview(assignments: Assignment[]): Promise<Record<string, unknown>> {
  const key = `stats:overview:${scopeKey(assignments)}`;
  const hit = cacheGet<Record<string, unknown>>(key);
  if (hit) return hit;

  const country = assignments.some((a) => a.scope_type === 'country');
  const userScope = applyScopeFilter(assignments, 'u');
  const requestScope = applyScopeFilter(assignments, 'br');

  const [donors] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS donors,
            SUM(CASE WHEN u.is_verified = 1 THEN 1 ELSE 0 END) AS verified_donors
       FROM users u
      WHERE u.status = 'active' AND ${country ? '1 = 1' : userScope.fragment}`,
    country ? [] : userScope.params
  );
  const [requests] = await pool.query<RowDataPacket[]>(
    `SELECT SUM(CASE WHEN br.status = 'active' THEN 1 ELSE 0 END) AS open_requests,
            SUM(CASE WHEN br.status = 'fulfilled' AND br.updated_at >= DATE_FORMAT(NOW(), '%Y-%m-01') THEN 1 ELSE 0 END) AS fulfilled_this_month
       FROM blood_requests br
      WHERE ${country ? '1 = 1' : requestScope.fragment}`,
    country ? [] : requestScope.params
  );
  const pendingParts: string[] = [];
  const pendingParams: unknown[] = [];
  for (const a of assignments) {
    if (a.scope_type === 'country') break;
    pendingParts.push(`(ra.scope_type = '${a.scope_type}' AND ra.scope_id = ?)`);
    pendingParams.push(a.scope_id);
  }
  const pendingWhere =
    country || pendingParts.length === 0
      ? "ra.status = 'pending'"
      : `ra.status = 'pending' AND (${pendingParts.join(' OR ')})`;
  const [pendingAssignments] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS c FROM role_assignments ra WHERE ${pendingWhere}`,
    country ? [] : pendingParams
  );
  const [pendingDeletes] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS c FROM delete_requests WHERE status = 'pending'"
  );
  const [openReports] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS c FROM reports WHERE status = 'pending'"
  );

  // OTP health for the dashboard widget. Codes are marked used_at on a
  // successful verify; rows older than a day are purged by requestOtp.
  const [otp] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS sent,
            SUM(CASE WHEN used_at IS NOT NULL AND used_at >= CURDATE() THEN 1 ELSE 0 END) AS verified,
            SUM(CASE WHEN used_at IS NULL AND expires_at < NOW() THEN 1 ELSE 0 END) AS expired
       FROM otp_codes
      WHERE created_at >= CURDATE()`
  );
  const otpSent = Number(otp[0]?.sent ?? 0);
  const otpVerified = Number(otp[0]?.verified ?? 0);

  const data = {
    donors: Number(donors[0].donors ?? 0),
    verified_donors: Number(donors[0].verified_donors ?? 0),
    open_requests: Number(requests[0].open_requests ?? 0),
    fulfilled_this_month: Number(requests[0].fulfilled_this_month ?? 0),
    pending_assignment_approvals: Number(pendingAssignments[0].c ?? 0),
    pending_delete_requests: Number(pendingDeletes[0].c ?? 0),
    open_reports: Number(openReports[0].c ?? 0),
    otp_sent_today: otpSent,
    otp_verified_today: otpVerified,
    otp_success_rate: otpSent > 0 ? Math.round((otpVerified / otpSent) * 100) : null,
    otp_expired_today: Number(otp[0]?.expired ?? 0)
  };
  cacheSet(key, data, ADMIN_TTL_MS);
  return data;
}

export async function byArea(
  assignments: Assignment[],
  level: 'district' | 'upazila' | 'union',
  parentId?: number
): Promise<unknown[]> {
  const key = `stats:by-area:${level}:${parentId ?? 'all'}:${scopeKey(assignments)}`;
  const hit = cacheGet<unknown[]>(key);
  if (hit) return hit;

  const table = level === 'district' ? 'districts' : level === 'upazila' ? 'upazilas' : 'unions';
  const areaColumn = level === 'district' ? 'district_id' : level === 'upazila' ? 'upazila_id' : 'union_id';
  const parentFilter = parentId !== undefined ? `WHERE a.id = ?` : '';

  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT a.id, a.name_bn, a.name_en,
            (SELECT COUNT(*) FROM users u WHERE u.${areaColumn} = a.id AND u.status = 'active') AS donors,
            (SELECT COUNT(*) FROM blood_requests br WHERE br.${areaColumn} = a.id AND br.status = 'active') AS open_requests,
            (SELECT COUNT(*) FROM blood_requests br WHERE br.${areaColumn} = a.id AND br.status = 'fulfilled') AS fulfilled_requests,
            (SELECT AVG(TIMESTAMPDIFF(MINUTE, br.created_at, rr.created_at))
               FROM blood_requests br
               JOIN request_responses rr ON rr.request_id = br.id
              WHERE br.${areaColumn} = a.id) AS avg_response_minutes
       FROM ${table} a ${parentFilter}
      ORDER BY donors DESC
      LIMIT 200`,
    parentId !== undefined ? [parentId] : []
  );
  const data = rows.map((r) => ({
    id: Number(r.id),
    name_bn: r.name_bn,
    name_en: r.name_en,
    donors: Number(r.donors),
    open_requests: Number(r.open_requests),
    fulfilled_requests: Number(r.fulfilled_requests),
    fulfilled_rate:
      Number(r.open_requests) + Number(r.fulfilled_requests) > 0
        ? Number((Number(r.fulfilled_requests) / (Number(r.open_requests) + Number(r.fulfilled_requests))).toFixed(3))
        : 0,
    avg_response_minutes: r.avg_response_minutes == null ? null : Number(Number(r.avg_response_minutes).toFixed(1))
  }));
  cacheSet(key, data, ADMIN_TTL_MS);
  return data;
}

export async function bloodGroups(assignments: Assignment[]): Promise<unknown[]> {
  const key = `stats:blood-groups:${scopeKey(assignments)}`;
  const hit = cacheGet<unknown[]>(key);
  if (hit) return hit;

  const scope = applyScopeFilter(assignments, 'u');
  const country = assignments.some((a) => a.scope_type === 'country');
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT u.blood_group,
            COUNT(*) AS donors,
            SUM(CASE WHEN u.is_available = 1 THEN 1 ELSE 0 END) AS available_donors
       FROM users u
      WHERE u.status = 'active' AND ${country ? '1 = 1' : scope.fragment}
      GROUP BY u.blood_group ORDER BY u.blood_group`,
    country ? [] : scope.params
  );
  const data = rows.map((r) => ({
    blood_group: r.blood_group,
    donors: Number(r.donors),
    available_donors: Number(r.available_donors)
  }));
  cacheSet(key, data, ADMIN_TTL_MS);
  return data;
}

export async function timeseries(
  assignments: Assignment[],
  metric: 'requests' | 'donations',
  days: number
): Promise<unknown[]> {
  const key = `stats:timeseries:${metric}:${days}:${scopeKey(assignments)}`;
  const hit = cacheGet<unknown[]>(key);
  if (hit) return hit;

  const scope = applyScopeFilter(assignments, 'br');
  const country = assignments.some((a) => a.scope_type === 'country');
  const sql =
    metric === 'requests'
      ? `SELECT DATE(br.created_at) AS day, COUNT(*) AS count
           FROM blood_requests br
          WHERE br.created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
            AND ${country ? '1 = 1' : scope.fragment}
          GROUP BY DATE(br.created_at) ORDER BY day`
      : `SELECT DATE(d.donated_at) AS day, COUNT(*) AS count
           FROM donations d
          WHERE d.donated_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
            AND ${country ? '1 = 1' : 'EXISTS (SELECT 1 FROM blood_requests br WHERE br.id = d.request_id AND ' + scope.fragment + ')'}
          GROUP BY DATE(d.donated_at) ORDER BY day`;
  const params = metric === 'requests' ? [days, ...(country ? [] : scope.params)] : [days];

  const [rows] = await pool.query<RowDataPacket[]>(sql, params);
  const data = rows.map((r) => ({ day: r.day, count: Number(r.count) }));
  cacheSet(key, data, ADMIN_TTL_MS);
  return data;
}

export async function moderators(assignments: Assignment[]): Promise<unknown[]> {
  const key = `stats:moderators:${scopeKey(assignments)}`;
  const hit = cacheGet<unknown[]>(key);
  if (hit) return hit;

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT a.actor_id, u.name, COUNT(*) AS actions,
            MAX(a.created_at) AS last_action_at
       FROM audit_logs a
       JOIN users u ON u.id = a.actor_id
      WHERE a.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) AND a.actor_type = 'user'
      GROUP BY a.actor_id, u.name
      ORDER BY actions DESC
      LIMIT 100`
  );
  const data = rows.map((r) => ({
    user_id: Number(r.actor_id),
    name: r.name,
    actions: Number(r.actions),
    last_action_at: r.last_action_at
  }));
  cacheSet(key, data, ADMIN_TTL_MS);
  return data;
}

export async function publicStats(): Promise<Record<string, unknown>> {
  const key = 'stats:public';
  const hit = cacheGet<Record<string, unknown>>(key);
  if (hit) return hit;

  const [donors] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS c, SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END) AS available FROM users WHERE status = 'active'"
  );
  const [fulfilled] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS c, SUM(CASE WHEN created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01') THEN 1 ELSE 0 END) AS this_month FROM blood_requests WHERE status = 'fulfilled'"
  );
  const [urgent] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS c FROM blood_requests WHERE status = 'active' AND is_urgent = 1"
  );
  const [districts] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(DISTINCT district_id) AS c FROM users WHERE status = \'active\''
  );
  const [newDonors] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS c FROM users WHERE status IN ('active','suspended') AND created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')"
  );
  const data = {
    donors: Number(donors[0].c),
    active_donors: Number(donors[0].available ?? 0),
    fulfilled_requests: Number(fulfilled[0].c),
    fulfilled_requests_this_month: Number(fulfilled[0].this_month ?? 0),
    urgent_requests: Number(urgent[0].c),
    districts_covered: Number(districts[0].c),
    new_donors_this_month: Number(newDonors[0].c)
  };
  cacheSet(key, data, PUBLIC_TTL_MS);
  return data;
}

export async function appConfig() {
  const otpEnabled = await getSetting('otp_enabled');
  return {
    min_version: env.APP_MIN_VERSION,
    maintenance: env.MAINTENANCE_MODE === 'true',
    message: env.MAINTENANCE_MESSAGE,
    otp_enabled: otpEnabled === 'true',
    donation_gap_days: env.DONATION_GAP_DAYS,
    female_gap_days: env.FEMALE_GAP_DAYS ?? null
  };
}
