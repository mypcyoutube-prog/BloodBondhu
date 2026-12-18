import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { Assignment } from '../roles/roles.constants';

export interface AuditLogRow extends RowDataPacket {
  id: number;
  actor_id: number | null;
  actor_type: 'user' | 'system';
  action: string;
  target_type: string | null;
  target_id: number | null;
  scope_district_id: number | null;
  scope_upazila_id: number | null;
  scope_union_id: number | null;
  details: string | null;
  ip: string | null;
  created_at: string;
  actor_name: string | null;
}

/*
 * Append-only visibility: union_mod sees only own actions; upazila_moderator sees
 * own actions plus anything scoped to their upazila; district roles see their
 * district scope plus own; owner sees everything.
 */
export function auditScope(
  assignments: Assignment[],
  selfId: number
): { fragment: string; params: unknown[] } {
  if (assignments.some((a) => a.scope_type === 'country')) {
    return { fragment: '1 = 1', params: [] };
  }
  const parts: string[] = ['l.actor_id = ?'];
  const params: unknown[] = [selfId];
  for (const a of assignments) {
    if (a.role === 'district_moderator' || a.role === 'volunteer') {
      parts.push('l.scope_district_id = ?');
      params.push(a.scope_id);
    } else if (a.role === 'upazila_moderator') {
      parts.push('l.scope_upazila_id = ?');
      params.push(a.scope_id);
    }
  }
  return { fragment: `(${parts.join(' OR ')})`, params };
}

export async function listLogs(
  assignments: Assignment[],
  selfId: number,
  filters: {
    actor_id?: number;
    action?: string;
    target_type?: string;
    from?: string;
    to?: string;
  },
  page: number,
  limit: number
): Promise<{ items: AuditLogRow[]; total: number }> {
  const where: string[] = [];
  const params: unknown[] = [];

  const scope = auditScope(assignments, selfId);
  where.push(scope.fragment);
  params.push(...scope.params);

  if (filters.actor_id !== undefined) {
    where.push('l.actor_id = ?');
    params.push(filters.actor_id);
  }
  if (filters.action) {
    where.push('l.action = ?');
    params.push(filters.action);
  }
  if (filters.target_type) {
    where.push('l.target_type = ?');
    params.push(filters.target_type);
  }
  if (filters.from) {
    where.push('l.created_at >= ?');
    params.push(`${filters.from} 00:00:00`);
  }
  if (filters.to) {
    where.push('l.created_at <= ?');
    params.push(`${filters.to} 23:59:59`);
  }

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const offset = (page - 1) * limit;
  const [items] = await pool.query<RowDataPacket[]>(
    `SELECT l.*, u.name AS actor_name FROM audit_logs l
      LEFT JOIN users u ON u.id = l.actor_id
      ${whereSql} ORDER BY l.created_at DESC, l.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [totals] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS c FROM audit_logs l ${whereSql}`,
    params
  );
  return { items: items as AuditLogRow[], total: Number(totals[0].c) };
}
