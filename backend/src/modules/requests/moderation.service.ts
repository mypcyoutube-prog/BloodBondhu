import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { writeAudit } from '../audit/audit';
import { notify } from '../notifications/notify';
import { Assignment, ROLE_RANK } from '../roles/roles.constants';
import { applyScopeFilter, getActiveAssignments, hasAnyAccess } from '../roles/scope.service';
import { RequestRow } from './matching';

async function loadRequest(requestId: number): Promise<RequestRow> {
  const [rows] = await pool.execute<RequestRow[]>('SELECT * FROM blood_requests WHERE id = ? LIMIT 1', [
    requestId
  ]);
  if (!rows[0]) throw new AppError(404, 'not_found', 'Request does not exist');
  return rows[0];
}

async function requireInScope(actorId: number, row: RequestRow): Promise<void> {
  const assignments = await getActiveAssignments(actorId);
  if (
    !hasAnyAccess(assignments, {
      district_id: Number(row.district_id),
      upazila_id: Number(row.upazila_id),
      union_id: row.union_id == null ? null : Number(row.union_id)
    })
  ) {
    throw new AppError(403, 'OUT_OF_SCOPE', 'This request is outside your moderation scope');
  }
}

function requestScopeFragment(assignments: Assignment[]): { fragment: string; params: any[] } {
  return applyScopeFilter(assignments, 'br');
}

export async function listAdminRequests(
  actorId: number,
  filters: {
    status?: string;
    blood_group?: string;
    district_id?: number;
    upazila_id?: number;
    union_id?: number;
    reported?: boolean;
    escalated_level?: string;
    page: number;
    limit: number;
  }
): Promise<Record<string, unknown>> {
  const assignments = await getActiveAssignments(actorId);
  const { fragment, params } = requestScopeFragment(assignments);

  const where = [fragment];
  const values: any[] = [...params];
  if (filters.status) {
    where.push('br.status = ?');
    values.push(filters.status);
  }
  if (filters.blood_group) {
    where.push('br.blood_group = ?');
    values.push(filters.blood_group);
  }
  if (filters.district_id != null) {
    where.push('br.district_id = ?');
    values.push(filters.district_id);
  }
  if (filters.upazila_id != null) {
    where.push('br.upazila_id = ?');
    values.push(filters.upazila_id);
  }
  if (filters.union_id != null) {
    where.push('br.union_id = ?');
    values.push(filters.union_id);
  }
  if (filters.reported) {
    where.push('br.reported_count >= ?');
    values.push(env.REPORT_THRESHOLD);
  }
  if (filters.escalated_level) {
    where.push('br.escalated_level = ?');
    values.push(filters.escalated_level);
  }

  const whereSql = where.join(' AND ');
  const offset = (filters.page - 1) * filters.limit;

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM blood_requests br WHERE ${whereSql}`,
    values
  );
  const total = Number(countRows[0].total);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT br.id, br.requester_id, br.patient_name, br.blood_group, br.bags_needed,
            br.hospital_name, br.district_id, br.upazila_id, br.union_id, br.is_urgent,
            br.needed_by, br.status, br.escalated_level, br.reported_count, br.created_at,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            un.name_bn AS union_bn, un.name_en AS union_en
       FROM blood_requests br
       LEFT JOIN districts d ON d.id = br.district_id
       LEFT JOIN upazilas up ON up.id = br.upazila_id
       LEFT JOIN unions un ON un.id = br.union_id
      WHERE ${whereSql}
      ORDER BY br.is_urgent DESC, br.created_at DESC
      LIMIT ? OFFSET ?`,
    [...values, filters.limit, offset]
  );

  return { items: rows, page: filters.page, limit: filters.limit, total };
}

export async function hideRequest(
  actorId: number,
  requestId: number,
  reason: string,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  await requireInScope(actorId, row);
  if (row.status !== 'active') {
    throw new AppError(409, 'invalid_state', 'Only active requests can be hidden');
  }
  await pool.execute(
    "UPDATE blood_requests SET status = 'hidden', hidden_by = ?, hidden_reason = ?, last_moderation_at = NOW() WHERE id = ?",
    [actorId, reason, requestId]
  );
  await writeAudit({
    actorId,
    action: 'request.hidden',
    targetType: 'blood_request',
    targetId: requestId,
    details: { reason },
    ip: ip ?? null
  });
  await notify(Number(row.requester_id), {
    type: 'REQUEST_HIDDEN',
    title: 'আপনার অনুরোধ লুকানো হয়েছে',
    body: reason,
    refType: 'request',
    refId: requestId
  });
  return { id: requestId, status: 'hidden' };
}

export async function restoreRequest(
  actorId: number,
  requestId: number,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  await requireInScope(actorId, row);
  if (row.status !== 'hidden') {
    throw new AppError(409, 'invalid_state', 'Only hidden requests can be restored');
  }

  if (row.hidden_by != null && Number(row.hidden_by) !== actorId) {
    const [hiderRoleRows] = await pool.execute<RowDataPacket[]>(
      "SELECT role FROM role_assignments WHERE user_id = ? AND status = 'active'",
      [row.hidden_by]
    );
    const [actorRoleRows] = await pool.execute<RowDataPacket[]>(
      "SELECT role FROM role_assignments WHERE user_id = ? AND status = 'active'",
      [actorId]
    );
    const hiderRank = hiderRoleRows.reduce(
      (max, r) => Math.max(max, ROLE_RANK[r.role as keyof typeof ROLE_RANK] ?? 0),
      0
    );
    const actorRank = actorRoleRows.reduce(
      (max, r) => Math.max(max, ROLE_RANK[r.role as keyof typeof ROLE_RANK] ?? 0),
      0
    );
    if (actorRank < hiderRank) {
      throw new AppError(403, 'FORBIDDEN_ROLE', 'Only the moderator who hid it or a higher role can restore');
    }
  }

  await pool.execute(
    "UPDATE blood_requests SET status = 'active', hidden_by = NULL, hidden_reason = NULL, last_moderation_at = NOW() WHERE id = ?",
    [requestId]
  );
  await writeAudit({
    actorId,
    action: 'request.restored',
    targetType: 'blood_request',
    targetId: requestId,
    details: {},
    ip: ip ?? null
  });
  return { id: requestId, status: 'active' };
}

export async function createDeleteRequest(
  actorId: number,
  requestId: number,
  reason: string,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  await requireInScope(actorId, row);
  if (['deleted', 'delete_requested'].includes(row.status)) {
    throw new AppError(409, 'invalid_state', `Request is already ${row.status}`);
  }

  const [dup] = await pool.execute<RowDataPacket[]>(
    "SELECT id FROM delete_requests WHERE target_type = 'blood_request' AND target_id = ? AND status = 'pending' LIMIT 1",
    [requestId]
  );
  if (dup.length > 0) {
    throw new AppError(409, 'duplicate_request', 'A pending delete request already exists');
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO delete_requests (target_type, target_id, requested_by, reason)
     VALUES ('blood_request', ?, ?, ?)`,
    [requestId, actorId, reason]
  );
  await pool.execute(
    "UPDATE blood_requests SET status = 'delete_requested', delete_requested_by = ?, delete_requested_at = NOW() WHERE id = ?",
    [actorId, requestId]
  );

  await writeAudit({
    actorId,
    action: 'request.delete_requested',
    targetType: 'blood_request',
    targetId: requestId,
    details: { reason, delete_request_id: result.insertId },
    ip: ip ?? null
  });

  const [supers] = await pool.execute<RowDataPacket[]>(
    "SELECT user_id FROM role_assignments WHERE role = 'super_admin' AND status = 'active'"
  );
  await notify(
    supers.map((r) => Number(r.user_id)),
    {
      type: 'DELETE_REQUEST_PENDING',
      title: 'রক্তের অনুরোধ মুছে ফেলার অনুরোধ',
      body: reason,
      refType: 'request',
      refId: requestId
    }
  );

  return { id: requestId, delete_request_id: result.insertId, status: 'delete_requested' };
}

export async function listDeleteRequests(
  actorId: number,
  page: number,
  limit: number
): Promise<Record<string, unknown>> {
  const [assignments] = await pool.execute<RowDataPacket[]>(
    "SELECT role FROM role_assignments WHERE user_id = ? AND role = 'super_admin' AND status = 'active' LIMIT 1",
    [actorId]
  );
  const isSuper = assignments.length > 0;

  const where = isSuper ? "dr.status = 'pending'" : 'dr.requested_by = ?';
  const params: any[] = isSuper ? [] : [actorId];
  const offset = (page - 1) * limit;

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM delete_requests dr WHERE ${where}`,
    params
  );
  const total = Number(countRows[0].total);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT dr.*, u.name AS requester_name
       FROM delete_requests dr
       LEFT JOIN users u ON u.id = dr.requested_by
      WHERE ${where}
      ORDER BY dr.created_at ASC
      LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { items: rows, page, limit, total, is_super_admin: isSuper };
}

async function loadDeleteRequest(deleteRequestId: number): Promise<RowDataPacket> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT * FROM delete_requests WHERE id = ? LIMIT 1',
    [deleteRequestId]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'Delete request does not exist');
  return rows[0];
}

export async function approveDeleteRequest(
  actorId: number,
  deleteRequestId: number,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const dr = await loadDeleteRequest(deleteRequestId);
  if (dr.status !== 'pending') {
    throw new AppError(409, 'invalid_state', 'Only pending delete requests can be approved');
  }

  if (dr.target_type === 'blood_request') {
    await pool.execute(
      "UPDATE blood_requests SET status = 'deleted', deleted_at = NOW() WHERE id = ?",
      [dr.target_id]
    );
  } else if (dr.target_type === 'user') {
    await pool.execute(
      "UPDATE users SET status = 'removed', deleted_at = NOW(), is_available = 0, consent_donor_listing = 0 WHERE id = ?",
      [dr.target_id]
    );
  }

  await pool.execute(
    "UPDATE delete_requests SET status = 'approved', reviewed_by = ?, reviewed_at = NOW() WHERE id = ?",
    [actorId, deleteRequestId]
  );

  await writeAudit({
    actorId,
    action: 'delete_request.approved',
    targetType: String(dr.target_type),
    targetId: Number(dr.target_id),
    details: { delete_request_id: deleteRequestId, reason: dr.reason },
    ip: ip ?? null
  });

  if (dr.requested_by != null) {
    await notify(Number(dr.requested_by), {
      type: 'DELETE_APPROVED',
      title: 'মুছে ফেলার অনুরোধ অনুমোদিত',
      body: 'আপনার অনুরোধ অনুমোদিত হয়েছে।',
      refType: 'delete_request',
      refId: deleteRequestId
    });
  }

  return { id: deleteRequestId, status: 'approved', target_type: dr.target_type, target_id: dr.target_id };
}

export async function rejectDeleteRequest(
  actorId: number,
  deleteRequestId: number,
  reason: string,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const dr = await loadDeleteRequest(deleteRequestId);
  if (dr.status !== 'pending') {
    throw new AppError(409, 'invalid_state', 'Only pending delete requests can be rejected');
  }

  if (dr.target_type === 'blood_request') {
    await pool.execute(
      `UPDATE blood_requests SET status = ?, delete_requested_by = NULL, delete_requested_at = NULL WHERE id = ? AND status = 'delete_requested'`,
      [env.DELETE_REJECT_RESTORE, dr.target_id]
    );
  }

  await pool.execute(
    "UPDATE delete_requests SET status = 'rejected', reviewed_by = ?, review_reason = ?, reviewed_at = NOW() WHERE id = ?",
    [actorId, reason, deleteRequestId]
  );

  await writeAudit({
    actorId,
    action: 'delete_request.rejected',
    targetType: String(dr.target_type),
    targetId: Number(dr.target_id),
    details: { delete_request_id: deleteRequestId, reason },
    ip: ip ?? null
  });

  if (dr.requested_by != null) {
    await notify(Number(dr.requested_by), {
      type: 'DELETE_REJECTED',
      title: 'মুছে ফেলার অনুরোধ বাতিল',
      body: reason,
      refType: 'delete_request',
      refId: deleteRequestId
    });
  }

  return { id: deleteRequestId, status: 'rejected' };
}

export async function purgeRequest(
  actorId: number,
  requestId: number,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  if (row.status !== 'deleted') {
    throw new AppError(409, 'invalid_state', 'Only soft-deleted requests can be purged');
  }
  const deletedAt = row.deleted_at ? new Date(row.deleted_at).getTime() : 0;
  const purgeAfterMs = env.PURGE_AFTER_DAYS * 86_400_000;
  if (Date.now() - deletedAt < purgeAfterMs) {
    throw new AppError(
      409,
      'purge_too_early',
      `This item can be purged ${env.PURGE_AFTER_DAYS} days after deletion`
    );
  }

  await writeAudit({
    actorId,
    action: 'request.purged',
    targetType: 'blood_request',
    targetId: requestId,
    details: { full_row: row }
  });

  await pool.execute('DELETE FROM blood_requests WHERE id = ?', [requestId]);

  return { id: requestId, status: 'purged' };
}
