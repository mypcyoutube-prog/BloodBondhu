import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { Assignment } from '../roles/roles.constants';
import { notify } from '../notifications/notify';
import { writeAudit } from '../audit/audit';

export interface BroadcastRow extends RowDataPacket {
  id: number;
  title: string;
  body: string;
  audience: 'country' | 'district' | 'upazila' | 'union';
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
  blood_group: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'sent';
  sent_by: number;
  approved_by: number | null;
  recipient_count: number;
  review_reason: string | null;
  reviewed_at: string | null;
  sent_at: string | null;
  created_at: string;
}

const AUDIENCE_ROLE_MAX: Record<string, Array<BroadcastRow['audience']>> = {
  super_admin: ['country', 'district', 'upazila', 'union'],
  district_leader: ['district', 'upazila', 'union'],
  district_assistant: ['district', 'upazila', 'union'],
  upazila_mod: ['upazila', 'union'],
  union_mod: ['union']
};

export async function createBroadcast(
  actor: { id: number; assignments: Assignment[]; ip?: string },
  data: { title: string; body: string; scope_type: BroadcastRow['audience']; scope_id?: number | null; blood_group?: string }
): Promise<BroadcastRow> {
  const top = actor.assignments.reduce(
    (best, a) => (RANK[a.role] > RANK[best.role] ? a : best),
    actor.assignments[0]
  );
  if (!top) throw new AppError(403, 'FORBIDDEN_ROLE', 'No active role');

  const allowed = AUDIENCE_ROLE_MAX[top.role];
  if (!allowed || !allowed.includes(data.scope_type)) {
    throw new AppError(403, 'OUT_OF_SCOPE', 'You cannot broadcast to this audience');
  }

  let districtId: number | null = null;
  let upazilaId: number | null = null;
  let unionId: number | null = null;

  if (top.scope_type === 'country') {
    districtId = data.scope_type === 'country' ? null : demandScopeId(data);
    upazilaId = data.scope_type === 'upazila' ? data.scope_id! : null;
    unionId = data.scope_type === 'union' ? data.scope_id! : null;
  } else {
    if (data.scope_type !== top.scope_type && !allowed.includes(data.scope_type)) {
      throw new AppError(403, 'OUT_OF_SCOPE', 'You cannot broadcast to this audience');
    }
    if (data.scope_type === 'union') {
      if (top.scope_type === 'union') {
        unionId = top.scope_id;
      } else {
        unionId = data.scope_id ?? null;
        if (unionId == null) throw new AppError(422, 'validation', 'scope_id is required for a union audience');
        const [rows] = await pool.execute<RowDataPacket[]>(
          'SELECT upazila_id, district_id FROM unions WHERE id = ? LIMIT 1',
          [unionId]
        );
        const u = rows[0];
        if (!u) throw new AppError(404, 'not_found', 'Union not found');
        if (
          (top.scope_type === 'upazila' && Number(u.upazila_id) !== top.scope_id) ||
          (top.scope_type === 'district' && Number(u.district_id) !== top.scope_id)
        ) {
          throw new AppError(403, 'OUT_OF_SCOPE', 'This union is outside your scope');
        }
        upazilaId = Number(u.upazila_id);
        districtId = Number(u.district_id);
      }
    } else if (data.scope_type === 'upazila') {
      if (top.scope_type === 'upazila') {
        upazilaId = top.scope_id;
      } else {
        upazilaId = data.scope_id ?? null;
        if (upazilaId == null) throw new AppError(422, 'validation', 'scope_id is required for an upazila audience');
        const [rows] = await pool.execute<RowDataPacket[]>(
          'SELECT district_id FROM upazilas WHERE id = ? LIMIT 1',
          [upazilaId]
        );
        const u = rows[0];
        if (!u) throw new AppError(404, 'not_found', 'Upazila not found');
        if (top.scope_type === 'district' && Number(u.district_id) !== top.scope_id) {
          throw new AppError(403, 'OUT_OF_SCOPE', 'This upazila is outside your scope');
        }
        districtId = Number(u.district_id);
      }
    } else if (data.scope_type === 'district') {
      if (top.scope_type === 'district') {
        districtId = top.scope_id;
      } else {
        districtId = demandScopeId(data);
      }
    } else {
      throw new AppError(403, 'OUT_OF_SCOPE', 'You cannot broadcast to the whole country');
    }
  }

  const [recent] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS c FROM broadcasts WHERE sent_by = ? AND created_at >= CURDATE()',
    [actor.id]
  );
  if (Number(recent[0].c) >= env.MAX_BROADCASTS_PER_DAY) {
    throw new AppError(429, 'broadcast_limit_reached', `Max ${env.MAX_BROADCASTS_PER_DAY} broadcasts per day`);
  }

  const isSuper = top.role === 'super_admin';
  const needsApproval = env.BROADCAST_NEEDS_APPROVAL === 'true' && !isSuper;
  const status: BroadcastRow['status'] = needsApproval ? 'pending' : 'approved';

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO broadcasts (title, body, audience, district_id, upazila_id, union_id, blood_group, status, sent_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [data.title, data.body, data.scope_type, districtId, upazilaId, unionId, data.blood_group ?? null, status, actor.id]
  );
  const id = Number(result.insertId);

  await writeAudit({
    actorId: actor.id,
    action: 'broadcast.created',
    targetType: 'broadcast',
    targetId: id,
    details: { audience: data.scope_type, status },
    ip: actor.ip
  });

  if (!needsApproval) {
    await sendBroadcast(id, isSuper ? actor.id : null, actor);
  }

  const [rows] = await pool.execute<BroadcastRow[]>('SELECT * FROM broadcasts WHERE id = ?', [id]);
  return rows[0];
}

function demandScopeId(data: { scope_id?: number | null }): number {
  if (data.scope_id == null) throw new AppError(422, 'validation', 'scope_id is required');
  return data.scope_id;
}

const RANK: Record<string, number> = {
  super_admin: 100,
  district_leader: 80,
  district_assistant: 60,
  upazila_mod: 40,
  union_mod: 20,
  user: 0
};

export async function sendBroadcast(
  broadcastId: number,
  approvedBy: number | null,
  actor?: { id: number; ip?: string }
): Promise<number> {
  const [rows] = await pool.execute<BroadcastRow[]>('SELECT * FROM broadcasts WHERE id = ? FOR UPDATE', [broadcastId]);
  const b = rows[0];
  if (!b) throw new AppError(404, 'not_found', 'Broadcast not found');
  if (b.status === 'sent') return b.recipient_count;

  const where: string[] = ["u.status = 'active'", 'u.consent_notifications = 1'];
  const params: unknown[] = [];
  if (b.blood_group) {
    where.push('u.blood_group = ?');
    params.push(b.blood_group);
  }
  if (b.audience === 'union') {
    where.push('u.union_id = ?');
    params.push(b.union_id);
  } else if (b.audience === 'upazila') {
    where.push('u.upazila_id = ?');
    params.push(b.upazila_id);
  } else if (b.audience === 'district') {
    where.push('u.district_id = ?');
    params.push(b.district_id);
  }

  const [users] = await pool.query<RowDataPacket[]>(
    `SELECT u.id FROM users u WHERE ${where.join(' AND ')}`,
    params
  );
  const userIds = users.map((u) => Number(u.id));

  let recipientCount = 0;
  if (userIds.length > 0) {
    await notify(userIds, {
      type: 'BROADCAST',
      title: b.title,
      body: b.body,
      refType: 'broadcast',
      refId: b.id
    });
    recipientCount = userIds.length;
  }

  await pool.execute<ResultSetHeader>(
    'UPDATE broadcasts SET status = ?, recipient_count = ?, approved_by = COALESCE(approved_by, ?), sent_at = NOW() WHERE id = ?',
    ['sent', recipientCount, approvedBy, broadcastId]
  );

  await writeAudit({
    actorId: approvedBy ?? actor?.id ?? null,
    action: 'broadcast.sent',
    targetType: 'broadcast',
    targetId: broadcastId,
    details: { recipients: recipientCount, audience: b.audience },
    ip: actor?.ip
  });

  return recipientCount;
}

export async function approve(broadcastId: number, superAdminId: number, ip?: string): Promise<BroadcastRow> {
  const [rows] = await pool.execute<BroadcastRow[]>("SELECT * FROM broadcasts WHERE id = ? AND status = 'pending'", [broadcastId]);
  if (!rows[0]) throw new AppError(404, 'not_found', 'Pending broadcast not found');
  await sendBroadcast(broadcastId, superAdminId, { id: superAdminId, ip });
  const [sent] = await pool.execute<BroadcastRow[]>('SELECT * FROM broadcasts WHERE id = ?', [broadcastId]);
  return sent[0];
}

export async function reject(broadcastId: number, superAdminId: number, reason: string, ip?: string): Promise<BroadcastRow> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE broadcasts SET status = 'rejected', review_reason = ?, approved_by = ?, reviewed_at = NOW()
      WHERE id = ? AND status = 'pending'`,
    [reason, superAdminId, broadcastId]
  );
  if (result.affectedRows === 0) throw new AppError(404, 'not_found', 'Pending broadcast not found');
  await writeAudit({
    actorId: superAdminId,
    action: 'broadcast.rejected',
    targetType: 'broadcast',
    targetId: broadcastId,
    details: { reason },
    ip
  });
  const [rows] = await pool.execute<BroadcastRow[]>('SELECT * FROM broadcasts WHERE id = ?', [broadcastId]);
  return rows[0];
}

export async function listPending(): Promise<BroadcastRow[]> {
  const [rows] = await pool.execute<BroadcastRow[]>(
    `SELECT b.*, u.name AS sender_name FROM broadcasts b LEFT JOIN users u ON u.id = b.sent_by
      WHERE b.status = 'pending' ORDER BY b.created_at ASC`
  );
  return rows;
}

export async function listHistory(
  assignments: Assignment[],
  status: string | undefined,
  page: number,
  limit: number
): Promise<{ items: BroadcastRow[]; total: number }> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (status) {
    where.push('b.status = ?');
    params.push(status);
  }
  const scopes = assignments.filter((a) => a.scope_type !== 'country');
  if (scopes.length > 0 && !assignments.some((a) => a.scope_type === 'country')) {
    const parts: string[] = [];
    for (const a of scopes) {
      if (a.scope_type === 'district') parts.push('b.district_id = ?');
      if (a.scope_type === 'upazila') parts.push('b.upazila_id = ?');
      if (a.scope_type === 'union') parts.push('b.union_id = ?');
      params.push(a.scope_id);
    }
    where.push(`(${parts.join(' OR ')})`);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const [items] = await pool.query<RowDataPacket[]>(
    `SELECT b.*, u.name AS sender_name FROM broadcasts b LEFT JOIN users u ON u.id = b.sent_by
      ${whereSql} ORDER BY b.created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [totals] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS c FROM broadcasts b ${whereSql}`,
    params
  );
  return { items: items as BroadcastRow[], total: Number(totals[0].c) };
}
