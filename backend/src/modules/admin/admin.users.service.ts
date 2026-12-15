import crypto from 'crypto';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { hashPassword } from '../../utils/password';
import { writeAudit } from '../audit/audit';
import { notify } from '../notifications/notify';
import {
  Assignment,
  ROLE_RANK,
  RoleName
} from '../roles/roles.constants';
import {
  getActiveAssignments,
  hasAnyAccess
} from '../roles/scope.service';
import { revokeAllForUser } from '../auth/token.service';

interface AdminUserRow extends RowDataPacket {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  blood_group: string;
  gender: string;
  status: 'active' | 'suspended' | 'removed';
  is_verified: number;
  is_available: number;
  district_id: number;
  upazila_id: number;
  union_id: number | null;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  union_bn: string | null;
  union_en: string | null;
}

async function requireInScope(actorId: number, target: { district_id: number; upazila_id: number | null; union_id: number | null }): Promise<void> {
  const assignments = await getActiveAssignments(actorId);
  if (!hasAnyAccess(assignments, target)) {
    throw new AppError(403, 'OUT_OF_SCOPE', 'This user is outside your moderation scope');
  }
}

async function requireMinRole(actorId: number, minRole: RoleName): Promise<Assignment[]> {
  const assignments = await getActiveAssignments(actorId);
  const best = assignments.reduce<Assignment | null>(
    (best, a) => (!best || ROLE_RANK[a.role] > ROLE_RANK[best.role] ? a : best),
    null
  );
  if (!best || ROLE_RANK[best.role] < ROLE_RANK[minRole]) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Your role cannot perform this action');
  }
  return assignments;
}

async function loadTargetUser(userId: number): Promise<AdminUserRow> {
  const [rows] = await pool.execute<AdminUserRow[]>(
    `SELECT u.id, u.name, u.phone, u.email, u.blood_group, u.gender, u.status, u.is_verified, u.is_available,
            u.district_id, u.upazila_id, u.union_id,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            un.name_bn AS union_bn, un.name_en AS union_en
       FROM users u
       LEFT JOIN districts d ON d.id = u.district_id
       LEFT JOIN upazilas up ON up.id = u.upazila_id
       LEFT JOIN unions un ON un.id = u.union_id
      WHERE u.id = ? AND u.deleted_at IS NULL LIMIT 1`,
    [userId]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'User does not exist');
  return rows[0];
}

export async function listUsers(
  actorId: number,
  filters: {
    blood_group?: string;
    status?: string;
    is_verified?: boolean;
    district_id?: number;
    upazila_id?: number;
    union_id?: number;
    q?: string;
    page: number;
    limit: number;
  }
): Promise<Record<string, unknown>> {
  const assignments = await getActiveAssignments(actorId);
  const { applyScopeFilter } = await import('../roles/scope.service');
  const { fragment, params } = applyScopeFilter(assignments, 'u');

  const where: string[] = ['u.deleted_at IS NULL', fragment];
  const values: any[] = [...params];

  if (filters.blood_group) {
    where.push('u.blood_group = ?');
    values.push(filters.blood_group);
  }
  if (filters.status) {
    where.push('u.status = ?');
    values.push(filters.status);
  }
  if (filters.is_verified !== undefined) {
    where.push('u.is_verified = ?');
    values.push(filters.is_verified ? 1 : 0);
  }
  if (filters.district_id != null) {
    where.push('u.district_id = ?');
    values.push(filters.district_id);
  }
  if (filters.upazila_id != null) {
    where.push('u.upazila_id = ?');
    values.push(filters.upazila_id);
  }
  if (filters.union_id != null) {
    where.push('u.union_id = ?');
    values.push(filters.union_id);
  }
  if (filters.q) {
    where.push('(u.name LIKE ? OR u.phone LIKE ?)');
    const like = `%${filters.q}%`;
    values.push(like, like);
  }

  const whereSql = where.join(' AND ');
  const offset = (filters.page - 1) * filters.limit;

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM users u WHERE ${whereSql}`,
    values
  );
  const total = Number(countRows[0].total);

  const [items] = await pool.execute<RowDataPacket[]>(
    `SELECT u.id, u.name, u.blood_group, u.gender, u.status, u.is_verified, u.is_available,
            u.district_id, u.upazila_id, u.union_id,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            un.name_bn AS union_bn, un.name_en AS union_en
       FROM users u
       LEFT JOIN districts d ON d.id = u.district_id
       LEFT JOIN upazilas up ON up.id = u.upazila_id
       LEFT JOIN unions un ON un.id = u.union_id
      WHERE ${whereSql}
      ORDER BY u.created_at DESC
      LIMIT ? OFFSET ?`,
    [...values, filters.limit, offset]
  );

  return { items, page: filters.page, limit: filters.limit, total };
}

export async function getUserDetail(
  actorId: number,
  targetId: number,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const target = await loadTargetUser(targetId);
  await requireInScope(actorId, target);

  await writeAudit({
    actorId,
    action: 'user.detail_viewed',
    targetType: 'user',
    targetId,
    details: { note: 'moderator viewed user detail including phone' },
    ip: ip ?? null
  });

  const [extra] = await pool.execute<RowDataPacket[]>(
    `SELECT
       (SELECT COUNT(*) FROM donations dn WHERE dn.donor_id = ?) AS donation_count,
       (SELECT COUNT(*) FROM reports r WHERE r.target_type = 'user' AND r.target_id = ? AND r.status = 'pending') AS open_reports,
       (SELECT COUNT(*) FROM role_assignments ra WHERE ra.user_id = ? AND ra.status = 'active') AS active_roles`,
    [targetId, targetId, targetId]
  );

  return { ...target, ...extra[0] };
}

export async function verifyUser(actorId: number, targetId: number, ip?: string | null) {
  await requireMinRole(actorId, 'union_mod');
  const target = await loadTargetUser(targetId);
  await requireInScope(actorId, target);

  await pool.execute('UPDATE users SET is_verified = 1 WHERE id = ?', [targetId]);
  await writeAudit({
    actorId,
    action: 'user.verified',
    targetType: 'user',
    targetId,
    details: {},
    ip: ip ?? null
  });
  await notify(targetId, {
    type: 'VERIFIED',
    title: 'ভেরিফাইড ব্যাজ',
    body: 'আপনার প্রোফাইল ভেরিফাই করা হয়েছে।',
    refType: 'user',
    refId: targetId
  });
  return { id: targetId, is_verified: true };
}

export async function suspendUser(
  actorId: number,
  targetId: number,
  reason: string,
  ip?: string | null
) {
  await requireMinRole(actorId, 'union_mod');
  const target = await loadTargetUser(targetId);
  await requireInScope(actorId, target);

  if (targetId === actorId) {
    throw new AppError(422, 'self_action', 'You cannot suspend your own account');
  }
  if (target.status === 'suspended') {
    throw new AppError(409, 'invalid_state', 'User is already suspended');
  }

  await pool.execute(
    "UPDATE users SET status = 'suspended', suspended_reason = ?, suspended_by = ? WHERE id = ?",
    [reason, actorId, targetId]
  );
  await writeAudit({
    actorId,
    action: 'user.suspended',
    targetType: 'user',
    targetId,
    details: { reason },
    ip: ip ?? null
  });
  await notify(targetId, {
    type: 'SUSPENDED',
    title: 'অ্যাকাউন্ট স্থগিত',
    body: reason,
    refType: 'user',
    refId: targetId
  });
  return { id: targetId, status: 'suspended' };
}

export async function unsuspendUser(actorId: number, targetId: number, ip?: string | null) {
  const target = await loadTargetUser(targetId);
  if (target.status !== 'suspended') {
    throw new AppError(409, 'invalid_state', 'User is not suspended');
  }
  await requireInScope(actorId, target);

  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT suspended_by FROM users WHERE id = ? LIMIT 1',
    [targetId]
  );
  const suspendedBy = rows[0]?.suspended_by == null ? null : Number(rows[0].suspended_by);

  if (suspendedBy !== null && suspendedBy !== actorId) {
    const actorAssignments = await getActiveAssignments(actorId);
    const actorBest = actorAssignments.reduce<Assignment | null>(
      (best, a) => (!best || ROLE_RANK[a.role] > ROLE_RANK[best.role] ? a : best),
      null
    );
    const [suspenderRows] = await pool.execute<RowDataPacket[]>(
      "SELECT role FROM role_assignments WHERE user_id = ? AND status = 'active'",
      [suspendedBy]
    );
    const suspenderBest = suspenderRows.reduce<RoleName | null>((best, r) => {
      const role = r.role as RoleName;
      return !best || ROLE_RANK[role] > ROLE_RANK[best] ? role : best;
    }, null);
    if (!actorBest || (suspenderBest && ROLE_RANK[actorBest.role] < ROLE_RANK[suspenderBest])) {
      throw new AppError(403, 'FORBIDDEN_ROLE', 'Only the same or a higher role can reverse this suspension');
    }
  }

  await pool.execute(
    "UPDATE users SET status = 'active', suspended_reason = NULL, suspended_by = NULL WHERE id = ?",
    [targetId]
  );
  await writeAudit({
    actorId,
    action: 'user.unsuspended',
    targetType: 'user',
    targetId,
    details: {},
    ip: ip ?? null
  });
  return { id: targetId, status: 'active' };
}

export async function requestUserDeletion(
  actorId: number,
  targetId: number,
  reason: string,
  ip?: string | null
) {
  const assignments = await requireMinRole(actorId, 'union_mod');
  const target = await loadTargetUser(targetId);
  await requireInScope(actorId, target);

  const [dup] = await pool.execute<RowDataPacket[]>(
    "SELECT id FROM delete_requests WHERE target_type = 'user' AND target_id = ? AND status = 'pending' LIMIT 1",
    [targetId]
  );
  if (dup.length > 0) {
    throw new AppError(409, 'duplicate_request', 'A pending delete request for this user already exists');
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO delete_requests (target_type, target_id, requested_by, reason)
     VALUES ('user', ?, ?, ?)`,
    [targetId, actorId, reason]
  );

  await writeAudit({
    actorId,
    action: 'user.delete_requested',
    targetType: 'user',
    targetId,
    details: { reason, delete_request_id: result.insertId },
    ip: ip ?? null
  });

  const isSuper = assignments.some((a) => a.role === 'super_admin');
  if (isSuper) {
    await pool.execute(
      "UPDATE users SET status = 'removed', deleted_at = NOW(), is_available = 0, consent_donor_listing = 0 WHERE id = ? AND status <> 'removed'",
      [targetId]
    );
    await writeAudit({
      actorId,
      action: 'user.removed',
      targetType: 'user',
      targetId,
      details: { reason },
      ip: ip ?? null
    });
    return { delete_request_id: result.insertId, status: 'removed' };
  }

  const [supers] = await pool.execute<RowDataPacket[]>(
    "SELECT user_id FROM role_assignments WHERE role = 'super_admin' AND status = 'active'"
  );
  await notify(
    supers.map((r) => Number(r.user_id)),
    {
      type: 'DELETE_REQUEST_PENDING',
      title: 'ইউজার মুছে ফেলার অনুরোধ',
      body: reason,
      refType: 'user',
      refId: targetId
    }
  );
  return { delete_request_id: result.insertId, status: 'pending' };
}

/*
 * super_admin-only: sets a temporary password for a user and signs out all
 * their devices. The plaintext password is returned ONCE to the admin and
 * never stored or logged — the audit entry records only the action.
 */
export async function temporaryPassword(
  actorId: number,
  targetId: number,
  ip?: string | null
) {
  const assignments = await requireMinRole(actorId, 'union_mod');
  if (!assignments.some((a) => a.role === 'super_admin')) {
    throw new AppError(403, 'forbidden', 'Only the owner can reset a password');
  }
  const target = await loadTargetUser(targetId);

  const raw = crypto.randomBytes(6).toString('base64').replace(/[^a-zA-Z0-9]/g, '');
  const password = `Bb${raw}7x`.slice(0, 12);
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    throw new AppError(500, 'generation_failed', 'Could not generate a temporary password');
  }

  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [
    hashPassword(password),
    targetId
  ]);
  await revokeAllForUser(targetId);
  await writeAudit({
    actorId,
    action: 'user.temporary_password_set',
    targetType: 'user',
    targetId,
    details: { note: 'temporary password issued; value not logged' },
    ip: ip ?? null
  });

  return { id: targetId, name: target.name, temporary_password: password };
}
