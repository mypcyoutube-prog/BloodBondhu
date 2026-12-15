import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { Assignment, ROLE_RANK } from '../roles/roles.constants';
import { writeAudit } from '../audit/audit';
import { notifyTemplate } from '../notifications/notify';

export interface EventRow extends RowDataPacket {
  id: number;
  title_bn: string;
  title_en: string | null;
  description: string | null;
  event_type: 'blood_camp' | 'awareness';
  venue: string | null;
  district_id: number;
  upazila_id: number;
  union_id: number | null;
  starts_at: string;
  ends_at: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed';
  created_by: number;
  approved_by: number | null;
  deleted_at: string | null;
  interest_count?: number;
}

export async function list(
  filters: { district_id?: number; upazila_id?: number; days: number },
  page: number,
  limit: number
): Promise<{ items: EventRow[]; total: number }> {
  const where: string[] = [
    "e.status = 'approved'",
    'e.deleted_at IS NULL',
    'e.starts_at >= NOW()',
    'e.starts_at <= DATE_ADD(NOW(), INTERVAL ? DAY)'
  ];
  const params: unknown[] = [filters.days];
  if (filters.district_id !== undefined) {
    where.push('e.district_id = ?');
    params.push(filters.district_id);
  }
  if (filters.upazila_id !== undefined) {
    where.push('e.upazila_id = ?');
    params.push(filters.upazila_id);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const offset = (page - 1) * limit;
  const [items] = await pool.query<RowDataPacket[]>(
    `SELECT e.*, (SELECT COUNT(*) FROM event_interests i WHERE i.event_id = e.id) AS interest_count,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en
       FROM events e
       LEFT JOIN districts d ON d.id = e.district_id
       LEFT JOIN upazilas up ON up.id = e.upazila_id
       ${whereSql} ORDER BY e.starts_at ASC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [totals] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS c FROM events e ${whereSql}`, params);
  return { items: items as EventRow[], total: Number(totals[0].c) };
}

function requireAreaAccess(
  assignments: Assignment[],
  districtId: number,
  upazilaId: number,
  unionId: number | null
): void {
  const okArea = assignments.some(
    (a) =>
      a.scope_type === 'country' ||
      (a.scope_type === 'district' && a.scope_id === districtId) ||
      (a.scope_type === 'upazila' && a.scope_id === upazilaId) ||
      (a.scope_type === 'union' && unionId != null && a.scope_id === unionId)
  );
  if (!okArea) throw new AppError(403, 'OUT_OF_SCOPE', 'This area is outside your scope');
}

export async function create(
  actor: { id: number; assignments: Assignment[]; ip?: string },
  data: Record<string, unknown>
): Promise<EventRow> {
  const top = actor.assignments.reduce(
    (best, a) => (ROLE_RANK[a.role] > ROLE_RANK[best.role] ? a : best),
    actor.assignments[0]
  );
  if (!top) throw new AppError(403, 'FORBIDDEN_ROLE', 'No active role');

  const districtId = Number(data.district_id);
  const upazilaId = Number(data.upazila_id);
  const unionId = (data.union_id as number | null) ?? null;
  requireAreaAccess(actor.assignments, districtId, upazilaId, unionId);

  if (data.ends_at && new Date(String(data.ends_at)) <= new Date(String(data.starts_at))) {
    throw new AppError(422, 'invalid_state', 'ends_at must be after starts_at');
  }

  const status: EventRow['status'] = top.role === 'super_admin' ? 'approved' : 'pending';
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO events (title_bn, title_en, description, event_type, venue, district_id, upazila_id, union_id, starts_at, ends_at, status, created_by, approved_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.title_bn,
      data.title_en ?? null,
      data.description ?? null,
      data.event_type,
      data.venue ?? null,
      districtId,
      upazilaId,
      unionId,
      data.starts_at,
      data.ends_at ?? null,
      status,
      actor.id,
      status === 'approved' ? actor.id : null
    ] as any[]
  );
  const id = Number(result.insertId);
  await writeAudit({
    actorId: actor.id,
    action: 'event.created',
    targetType: 'event',
    targetId: id,
    details: { status, title_bn: data.title_bn },
    ip: actor.ip
  });

  if (status === 'approved') {
    await notifyAreaUsers(id);
  }

  const [rows] = await pool.execute<EventRow[]>('SELECT * FROM events WHERE id = ?', [id]);
  return rows[0];
}

async function notifyAreaUsers(eventId: number): Promise<void> {
  const [rows] = await pool.execute<EventRow[]>('SELECT * FROM events WHERE id = ?', [eventId]);
  const ev = rows[0];
  if (!ev) return;
  const where: string[] = ["status = 'active'", 'consent_notifications = 1'];
  const params: unknown[] = [];
  if (ev.union_id != null) {
    where.push('union_id = ?');
    params.push(ev.union_id);
  } else {
    where.push('upazila_id = ?');
    params.push(ev.upazila_id);
  }
  const [users] = await pool.query<RowDataPacket[]>(
    `SELECT id FROM users WHERE ${where.join(' AND ')}`,
    params
  );
  const ids = users.map((u) => Number(u.id));
  if (ids.length === 0) return;
  await notifyTemplate(
    ids,
    'EVENT',
    { title: ev.title_bn, venue: ev.venue ?? '', date: String(ev.starts_at).slice(0, 16).replace('T', ' ') },
    'event',
    eventId
  );
}

export async function decide(
  moderatorId: number,
  assignments: Assignment[],
  eventId: number,
  decision: 'approved' | 'rejected',
  reason: string | undefined,
  ip?: string
): Promise<EventRow> {
  const [rows] = await pool.execute<EventRow[]>(
    'SELECT * FROM events WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [eventId]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'Event not found');
  const ev = rows[0];
  if (ev.status !== 'pending') {
    throw new AppError(409, 'invalid_state', 'Only pending events can be reviewed');
  }
  requireAreaAccess(assignments, ev.district_id, ev.upazila_id, ev.union_id);

  const top = assignments.reduce(
    (best, a) => (ROLE_RANK[a.role] > ROLE_RANK[best.role] ? a : best),
    assignments[0]
  );
  const creatorRank = await creatorRankOf(ev.created_by);
  if (ROLE_RANK[top.role] <= creatorRank) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Only a higher role can approve this event');
  }

  await pool.execute<ResultSetHeader>(
    'UPDATE events SET status = ?, approved_by = ? WHERE id = ?',
    [decision, moderatorId, eventId]
  );
  await writeAudit({
    actorId: moderatorId,
    action: decision === 'approved' ? 'event.approved' : 'event.rejected',
    targetType: 'event',
    targetId: eventId,
    details: { reason },
    ip
  });

  if (decision === 'approved') {
    await notifyAreaUsers(eventId);
  } else if (reason) {
    await notifyTemplate([ev.created_by], 'EVENT', { title: ev.title_bn, venue: '', date: reason }, 'event', eventId, {
      kind: 'event_rejected'
    });
  }

  const [updated] = await pool.execute<EventRow[]>('SELECT * FROM events WHERE id = ?', [eventId]);
  return updated[0];
}

async function creatorRankOf(userId: number): Promise<number> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT role FROM role_assignments WHERE user_id = ? AND status = 'active'",
    [userId]
  );
  return rows.reduce((max, r) => Math.max(max, ROLE_RANK[r.role as keyof typeof ROLE_RANK] ?? 0), 0);
}

export async function markInterest(userId: number, eventId: number): Promise<void> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT id FROM events WHERE id = ? AND status = 'approved' AND deleted_at IS NULL LIMIT 1",
    [eventId]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'Event not found');
  try {
    await pool.execute<ResultSetHeader>('INSERT IGNORE INTO event_interests (event_id, user_id) VALUES (?, ?)', [
      eventId,
      userId
    ]);
  } catch {
    // duplicate interest is fine
  }
}

export async function adminList(
  assignments: Assignment[],
  filters: { status?: string; days?: number },
  page: number,
  limit: number
): Promise<{ items: EventRow[]; total: number }> {
  const where: string[] = ['e.deleted_at IS NULL'];
  const params: unknown[] = [];
  if (filters.status) {
    where.push('e.status = ?');
    params.push(filters.status);
  }
  if (filters.days !== undefined) {
    where.push('e.starts_at >= DATE_SUB(NOW(), INTERVAL ? DAY)');
    params.push(filters.days);
  }
  if (!assignments.some((a) => a.scope_type === 'country')) {
    const scopeParts: string[] = [];
    for (const a of assignments) {
      if (a.scope_type === 'district') {
        scopeParts.push('e.district_id = ?');
        params.push(a.scope_id);
      } else if (a.scope_type === 'upazila') {
        scopeParts.push('e.upazila_id = ?');
        params.push(a.scope_id);
      } else if (a.scope_type === 'union') {
        scopeParts.push('e.union_id = ?');
        params.push(a.scope_id);
      }
    }
    if (scopeParts.length === 0) {
      return { items: [], total: 0 };
    }
    where.push(`(${scopeParts.join(' OR ')})`);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const offset = (page - 1) * limit;
  const [items] = await pool.query<RowDataPacket[]>(
    `SELECT e.*, (SELECT COUNT(*) FROM event_interests i WHERE i.event_id = e.id) AS interest_count
       FROM events e ${whereSql} ORDER BY e.starts_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [totals] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS c FROM events e ${whereSql}`,
    params
  );
  return { items: items as EventRow[], total: Number(totals[0].c) };
}
