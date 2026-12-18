import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { normalizePhone } from '../../utils/phone';
import { writeAudit } from '../audit/audit';
import { notify } from '../notifications/notify';
import { canAccessLocation, clearAssignmentCache, getActiveAssignments } from './scope.service';
import {
  Assignment,
  ROLE_CAPACITY,
  ROLE_RANK,
  ROLE_SCOPE,
  RoleName,
  ScopeLocation,
  ScopeType
} from './roles.constants';

export interface AssignmentRow extends RowDataPacket {
  id: number;
  user_id: number;
  role: RoleName;
  scope_type: ScopeType;
  scope_id: number | null;
  status: 'pending' | 'active' | 'rejected' | 'removed';
  proposed_by: number | null;
  approved_by: number | null;
  removal_requested: number;
  reason: string | null;
  review_reason: string | null;
  reviewed_at: Date | null;
  created_at: Date;
}

export interface UserRow extends RowDataPacket {
  id: number;
  phone: string;
  name: string;
  status: string;
  deleted_at: Date | null;
  district_id: number;
  upazila_id: number;
  union_id: number | null;
}

export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export function bestRole(assignments: Assignment[]): Assignment | null {
  if (assignments.length === 0) return null;
  return assignments.reduce((best, a) => (ROLE_RANK[a.role] > ROLE_RANK[best.role] ? a : best));
}

export function isOwner(assignments: Assignment[]): boolean {
  return assignments.some((a) => a.role === 'owner');
}

export function maskPhone(phone: string): string {
  if (phone.length < 8) return '**********';
  return `${phone.slice(0, 7)}****${phone.slice(-3)}`;
}

async function findUser(userId: number): Promise<UserRow | undefined> {
  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, phone, name, status, deleted_at, district_id, upazila_id, union_id FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [userId]
  );
  return rows[0];
}

async function findUserByPhone(phone: string): Promise<UserRow | undefined> {
  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, phone, name, status, deleted_at, district_id, upazila_id, union_id FROM users WHERE phone = ? AND deleted_at IS NULL LIMIT 1',
    [phone]
  );
  return rows[0];
}

async function activeSuperAdminIds(): Promise<number[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT user_id FROM role_assignments WHERE role = 'owner' AND status = 'active'"
  );
  return rows.map((r) => r.user_id);
}

async function assertCapacity(
  conn: PoolConnection,
  role: RoleName,
  scopeType: ScopeType,
  scopeId: number | null
): Promise<void> {
  const max = ROLE_CAPACITY[role];
  if (!max || scopeId === null) return;
  const lockName = `assign:${role}:${scopeType}:${scopeId}`;
  await conn.execute('SELECT GET_LOCK(?, 5) AS l', [lockName]);
  try {
    const [rows] = await conn.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS c FROM role_assignments WHERE role = ? AND scope_type = ? AND scope_id = ? AND status = 'active'",
      [role, scopeType, scopeId]
    );
    if (Number(rows[0].c) >= max) {
      throw new AppError(
        409,
        'role_capacity_reached',
        `This area already has the maximum number of ${role.replace(/_/g, ' ')}s`
      );
    }
  } finally {
    await conn.execute('SELECT RELEASE_LOCK(?) AS l', [lockName]);
  }
}

function isDupEntry(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: string }).code === 'ER_DUP_ENTRY');
}

async function resolveScopeExists(scopeType: ScopeType, scopeId: number | null): Promise<ScopeLocation> {
  if (scopeType === 'country') {
    return { district_id: null, upazila_id: null, union_id: null };
  }
  if (scopeId === null) {
    throw new AppError(422, 'invalid_scope', 'scope_id is required for this scope_type');
  }
  if (scopeType === 'district') {
    const [rows] = await pool.execute<RowDataPacket[]>('SELECT id FROM districts WHERE id = ? LIMIT 1', [scopeId]);
    if (rows.length === 0) throw new AppError(422, 'scope_not_found', 'District does not exist');
    return { district_id: scopeId, upazila_id: null, union_id: null };
  }
  if (scopeType === 'upazila') {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, district_id FROM upazilas WHERE id = ? LIMIT 1',
      [scopeId]
    );
    if (rows.length === 0) throw new AppError(422, 'scope_not_found', 'Upazila does not exist');
    return { district_id: rows[0].district_id, upazila_id: scopeId, union_id: null };
  }
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT un.id, un.upazila_id, up.district_id
       FROM unions un JOIN upazilas up ON up.id = un.upazila_id
      WHERE un.id = ? LIMIT 1`,
    [scopeId]
  );
  if (rows.length === 0) throw new AppError(422, 'scope_not_found', 'Union does not exist');
  return { district_id: rows[0].district_id, upazila_id: rows[0].upazila_id, union_id: scopeId };
}

function targetInScope(target: UserRow, scopeType: ScopeType, scopeId: number | null): boolean {
  if (scopeType === 'district') return target.district_id === scopeId;
  if (scopeType === 'upazila') return target.upazila_id === scopeId;
  if (scopeType === 'union') return target.union_id === scopeId;
  return true;
}

export async function propose(
  actorId: number,
  input: {
    user_id?: number;
    phone?: string;
    role: Exclude<RoleName, 'user'>;
    scope_type: ScopeType;
    scope_id?: number | null;
  },
  ip?: string | null
) {
  const actorAssignments = await getActiveAssignments(actorId);
  const actorBest = bestRole(actorAssignments);

  if (!actorBest || ROLE_RANK[actorBest.role] <= ROLE_RANK[input.role]) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'You cannot assign a role equal to or above your own');
  }
  if (actorBest.role === 'volunteer') {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Volunteers cannot propose appointments');
  }

  // The legacy volunteer role (formerly district_assistant) is no longer
  // proposable: volunteers are managed by the volunteers module.
  const mayPropose =
    actorBest.role === 'owner'
      ? true
      : actorBest.role === 'district_moderator'
        ? input.role === 'upazila_moderator'
        : actorBest.role === 'upazila_moderator'
          ? input.role === 'union_mod'
          : false;

  if (!mayPropose) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Your role cannot appoint this role');
  }

  const target = input.user_id
    ? await findUser(input.user_id)
    : await findUserByPhone(normalizePhone(input.phone ?? ''));
  if (!target || target.status !== 'active') {
    throw new AppError(404, 'target_not_found', 'Target user does not exist or is not active');
  }

  if (input.role === 'owner') {
    if (input.scope_type !== 'country' || input.scope_id != null) {
      throw new AppError(422, 'invalid_scope', 'owner scope must be country with no scope_id');
    }
  } else if (input.scope_type !== ROLE_SCOPE[input.role]) {
    throw new AppError(
      422,
      'invalid_scope',
      `Role ${input.role} requires scope_type ${ROLE_SCOPE[input.role]}`
    );
  }

  const scopeLocation = await resolveScopeExists(input.scope_type, input.scope_id ?? null);
  let warning: string | null = null;

  if (!isOwner(actorAssignments)) {
    if (!canAccessLocation(actorBest, scopeLocation)) {
      throw new AppError(403, 'OUT_OF_SCOPE', 'The target area is outside your moderation scope');
    }
    if (!targetInScope(target, input.scope_type, input.scope_id ?? null)) {
      throw new AppError(422, 'target_not_in_scope', 'The candidate does not live in this area');
    }
  } else if (input.scope_type !== 'country' && !targetInScope(target, input.scope_type, input.scope_id ?? null)) {
    warning = 'Candidate does not live in the assigned area; assigned by owner override.';
  }

  const [dup] = await pool.execute<RowDataPacket[]>(
    `SELECT id FROM role_assignments
      WHERE user_id = ? AND role = ? AND scope_type = ?
        AND IFNULL(scope_id, -1) = IFNULL(?, -1) AND status = 'pending' LIMIT 1`,
    [target.id, input.role, input.scope_type, input.scope_id ?? null]
  );
  if (dup.length > 0) {
    throw new AppError(409, 'duplicate_proposal', 'A pending proposal for this user, role and area already exists');
  }

  const targetAssignments = await getActiveAssignments(target.id);
  if (targetAssignments.length > 0) {
    throw new AppError(409, 'ALREADY_HAS_ROLE', 'The user already holds an active role');
  }

  const direct = isOwner(actorAssignments);
  const status = direct ? 'active' : 'pending';

  const insertId = await withTransaction(async (conn) => {
    if (direct) {
      await assertCapacity(conn, input.role, input.scope_type, input.scope_id ?? null);
    }
    try {
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO role_assignments
           (user_id, role, scope_type, scope_id, status, proposed_by, approved_by, reviewed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          target.id,
          input.role,
          input.scope_type,
          input.scope_id ?? null,
          status,
          actorId,
          direct ? actorId : null,
          direct ? new Date() : null
        ]
      );
      return result.insertId;
    } catch (err) {
      if (isDupEntry(err)) {
        throw new AppError(409, 'district_moderator_exists', 'This district already has an active district_moderator');
      }
      throw err;
    }
  });

  await writeAudit({
    actorId,
    action: direct ? 'assignment.created' : 'assignment.proposed',
    targetType: 'assignment',
    targetId: insertId,
    details: {
      role: input.role,
      scope_type: input.scope_type,
      scope_id: input.scope_id,
      target_user_id: target.id
    },
    ip: ip ?? null
  });

  if (direct) {
    await notify(target.id, {
      type: 'ASSIGNMENT_APPROVED',
      title: 'আপনি দায়িত্ব পেয়েছেন',
      body: `আপনাকে ${input.role} হিসেবে নিয়োগ দেওয়া হয়েছে।`,
      refType: 'assignment',
      refId: insertId
    });
  } else {
    await notify(target.id, {
      type: 'ASSIGNMENT_PROPOSED',
      title: 'নিয়োগের প্রস্তাব',
      body: 'আপনার জন্য একটি মডারেটর পদের প্রস্তাব দেওয়া হয়েছে; সুপার অ্যাডমিনের অনুমোদনের অপেক্ষায় আছে।',
      refType: 'assignment',
      refId: insertId
    });
    const supers = await activeSuperAdminIds();
    await notify(supers, {
      type: 'ASSIGNMENT_PROPOSED',
      title: 'নতুন নিয়োগ অনুমোদনের অপেক্ষায়',
      body: `${target.name}-কে ${input.role} হিসেবে প্রস্তাব করা হয়েছে।`,
      refType: 'assignment',
      refId: insertId
    });
  }

  clearAssignmentCache(target.id);

  return { id: insertId, status, warning };
}

export async function approve(actorId: number, assignmentId: number, ip?: string | null) {
  const result = await withTransaction(async (conn) => {
    const [rows] = await conn.execute<AssignmentRow[]>(
      'SELECT * FROM role_assignments WHERE id = ? FOR UPDATE',
      [assignmentId]
    );
    const row = rows[0];
    if (!row) throw new AppError(404, 'not_found', 'Assignment does not exist');
    if (row.status !== 'pending') {
      throw new AppError(409, 'invalid_state', 'Only pending assignments can be approved');
    }

    try {
      await assertCapacity(conn, row.role, row.scope_type, row.scope_id);
      await conn.execute(
        "UPDATE role_assignments SET status = 'active', approved_by = ?, reviewed_at = NOW() WHERE id = ?",
        [actorId, assignmentId]
      );
    } catch (err) {
      if (isDupEntry(err)) {
        throw new AppError(409, 'district_moderator_exists', 'This district already has an active district_moderator');
      }
      throw err;
    }

    await writeAudit({
      actorId,
      action: 'assignment.approved',
      targetType: 'assignment',
      targetId: assignmentId,
      details: { role: row.role, scope_type: row.scope_type, scope_id: row.scope_id, user_id: row.user_id },
      ip: ip ?? null
    });

    return row;
  });

  await notify(result.user_id, {
    type: 'ASSIGNMENT_APPROVED',
    title: 'আপনি দায়িত্ব পেয়েছেন',
    body: `আপনার ${result.role} পদটি অনুমোদিত হয়েছে।`,
    refType: 'assignment',
    refId: assignmentId
  });

  clearAssignmentCache(result.user_id);
  return { id: assignmentId, status: 'active' };
}

export async function reject(actorId: number, assignmentId: number, reason: string, ip?: string | null) {
  const row = await withTransaction(async (conn) => {
    const [rows] = await conn.execute<AssignmentRow[]>(
      'SELECT * FROM role_assignments WHERE id = ? FOR UPDATE',
      [assignmentId]
    );
    const found = rows[0];
    if (!found) throw new AppError(404, 'not_found', 'Assignment does not exist');
    if (found.status !== 'pending') {
      throw new AppError(409, 'invalid_state', 'Only pending assignments can be rejected');
    }
    await conn.execute(
      "UPDATE role_assignments SET status = 'rejected', review_reason = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?",
      [reason, actorId, assignmentId]
    );

    await writeAudit({
      actorId,
      action: 'assignment.rejected',
      targetType: 'assignment',
      targetId: assignmentId,
      details: { reason, user_id: found.user_id, role: found.role },
      ip: ip ?? null
    });

    return found;
  });

  const recipients = [row.user_id, row.proposed_by].filter((n): n is number => n !== null);
  await notify(recipients, {
    type: 'ASSIGNMENT_REJECTED',
    title: 'নিয়োগের প্রস্তাব বাতিল',
    body: reason,
    refType: 'assignment',
    refId: assignmentId
  });

  clearAssignmentCache(row.user_id);
  return { id: assignmentId, status: 'rejected' };
}

export async function listDependents(assignment: AssignmentRow): Promise<AssignmentRow[]> {
  if (assignment.scope_type === 'union') return [];
  if (assignment.scope_type === 'upazila') {
    const [rows] = await pool.execute<AssignmentRow[]>(
      `SELECT ra.* FROM role_assignments ra
        WHERE ra.status = 'active' AND ra.user_id <> ? AND ra.scope_type = 'union'
          AND ra.scope_id IN (SELECT id FROM unions WHERE upazila_id = ?)`,
      [assignment.user_id, assignment.scope_id]
    );
    return rows;
  }
  const [rows] = await pool.execute<AssignmentRow[]>(
    `SELECT ra.* FROM role_assignments ra
      WHERE ra.status = 'active' AND ra.user_id <> ? AND (
        (ra.scope_type = 'district' AND ra.scope_id = ?)
        OR (ra.scope_type = 'upazila' AND ra.scope_id IN (SELECT id FROM upazilas WHERE district_id = ?))
        OR (ra.scope_type = 'union' AND ra.scope_id IN (
             SELECT un.id FROM unions un JOIN upazilas up ON up.id = un.upazila_id WHERE up.district_id = ?))
      )`,
    [assignment.user_id, assignment.scope_id, assignment.scope_id, assignment.scope_id]
  );
  return rows;
}

export async function remove(actorId: number, assignmentId: number, reason: string, ip?: string | null) {
  const actorAssignments = await getActiveAssignments(actorId);
  const actorBest = bestRole(actorAssignments);
  if (!actorBest) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'You do not have permission for this action');
  }

  const [rows] = await pool.execute<AssignmentRow[]>(
    'SELECT * FROM role_assignments WHERE id = ? LIMIT 1',
    [assignmentId]
  );
  const row = rows[0];
  if (!row) throw new AppError(404, 'not_found', 'Assignment does not exist');
  if (row.status !== 'active') {
    throw new AppError(409, 'invalid_state', 'Only active assignments can be removed');
  }

  if (isOwner(actorAssignments)) {
    if (row.role === 'owner') {
      const supers = await activeSuperAdminIds();
      if (supers.length <= 1) {
        throw new AppError(
          409,
          'last_owner',
          'Cannot remove the last owner. Appoint another one first.'
        );
      }
    }

    await withTransaction(async (conn) => {
      await conn.execute(
        "UPDATE role_assignments SET status = 'removed', review_reason = ?, reviewed_by = ?, reviewed_at = NOW(), removal_requested = 0 WHERE id = ?",
        [reason, actorId, assignmentId]
      );
      return true;
    });

    const dependents = await listDependents(row);

    await writeAudit({
      actorId,
      action: 'assignment.removed',
      targetType: 'assignment',
      targetId: assignmentId,
      details: { reason, user_id: row.user_id, role: row.role, dependents: dependents.map((d) => d.id) },
      ip: ip ?? null
    });

    await notify(row.user_id, {
      type: 'ROLE_REMOVED',
      title: 'আপনার দায়িত্ব বাতিল হয়েছে',
      body: reason,
      refType: 'assignment',
      refId: assignmentId
    });

    clearAssignmentCache(row.user_id);
    return { id: assignmentId, status: 'removed', dependents };
  }

  if (actorBest.role === 'volunteer') {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Volunteers cannot request removals');
  }
  if (ROLE_RANK[actorBest.role] <= ROLE_RANK[row.role]) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'You can only request removal of roles below your own');
  }
  const scopeLocation = await resolveScopeExists(row.scope_type, row.scope_id);
  if (!canAccessLocation(actorBest, scopeLocation)) {
    throw new AppError(403, 'OUT_OF_SCOPE', 'This assignment is outside your moderation scope');
  }
  if (row.removal_requested === 1) {
    throw new AppError(409, 'duplicate_proposal', 'A removal request for this assignment already exists');
  }

  await pool.execute('UPDATE role_assignments SET removal_requested = 1 WHERE id = ?', [assignmentId]);

  await writeAudit({
    actorId,
    action: 'assignment.removal_requested',
    targetType: 'assignment',
    targetId: assignmentId,
    details: { reason, user_id: row.user_id, role: row.role },
    ip: ip ?? null
  });

  const supers = await activeSuperAdminIds();
  await notify(supers, {
    type: 'DELETE_REQUEST_PENDING',
    title: 'পদ প্রত্যাহারের অনুরোধ',
    body: `একজন ${row.role}-এর পদ প্রত্যাহারের অনুরোধ করা হয়েছে: ${reason}`,
    refType: 'assignment',
    refId: assignmentId
  });

  return { id: assignmentId, status: 'removal_requested', dependents: [] };
}

function assignmentScopeFragment(actorAssignments: Assignment[]): { fragment: string; params: any[] } {
  if (isOwner(actorAssignments)) {
    return { fragment: '1 = 1', params: [] };
  }
  const districts = [
    ...new Set(actorAssignments.filter((a) => a.scope_type === 'district').map((a) => a.scope_id))
  ];
  const upazilas = [
    ...new Set(actorAssignments.filter((a) => a.scope_type === 'upazila').map((a) => a.scope_id))
  ];
  const unions = [...new Set(actorAssignments.filter((a) => a.scope_type === 'union').map((a) => a.scope_id))];

  const parts: string[] = [];
  const params: any[] = [];
  if (districts.length > 0) {
    parts.push(`(ra.scope_type = 'district' AND ra.scope_id IN (?))`);
    params.push(districts);
    parts.push(`(ra.scope_type = 'upazila' AND ra.scope_id IN (SELECT id FROM upazilas WHERE district_id IN (?)))`);
    params.push(districts);
    parts.push(
      `(ra.scope_type = 'union' AND ra.scope_id IN (SELECT un.id FROM unions un JOIN upazilas up ON up.id = un.upazila_id WHERE up.district_id IN (?)))`
    );
    params.push(districts);
  }
  if (upazilas.length > 0) {
    parts.push(`(ra.scope_type = 'upazila' AND ra.scope_id IN (?))`);
    params.push(upazilas);
    parts.push(`(ra.scope_type = 'union' AND ra.scope_id IN (SELECT id FROM unions WHERE upazila_id IN (?)))`);
    params.push(upazilas);
  }
  if (unions.length > 0) {
    parts.push(`(ra.scope_type = 'union' AND ra.scope_id IN (?))`);
    params.push(unions);
  }
  if (parts.length === 0) {
    return { fragment: '1 = 0', params: [] };
  }
  return { fragment: `(${parts.join(' OR ')})`, params };
}

export async function listAssignments(
  actorId: number,
  filters: { status?: string; role?: string; page: number; limit: number }
) {
  const actorAssignments = await getActiveAssignments(actorId);
  const scope = assignmentScopeFragment(actorAssignments);

  const where: string[] = [scope.fragment];
  const params: any[] = [...scope.params];
  if (filters.status) {
    where.push('ra.status = ?');
    params.push(filters.status);
  }
  if (filters.role) {
    where.push('ra.role = ?');
    params.push(filters.role);
  }

  const whereSql = where.join(' AND ');
  const offset = (filters.page - 1) * filters.limit;

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM role_assignments ra WHERE ${whereSql}`,
    params
  );
  const total = Number(countRows[0].total);

  const [items] = await pool.execute<RowDataPacket[]>(
    `SELECT ra.id, ra.user_id, ra.role, ra.scope_type, ra.scope_id, ra.status,
            ra.removal_requested, ra.created_at, ra.reviewed_at,
            u.name AS candidate_name,
            proposer.name AS proposer_name,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            un.name_bn AS union_bn, un.name_en AS union_en
       FROM role_assignments ra
       JOIN users u ON u.id = ra.user_id
       LEFT JOIN users proposer ON proposer.id = ra.proposed_by
       LEFT JOIN districts d ON ra.scope_type = 'district' AND d.id = ra.scope_id
       LEFT JOIN upazilas up ON ra.scope_type = 'upazila' AND up.id = ra.scope_id
       LEFT JOIN unions un ON ra.scope_type = 'union' AND un.id = ra.scope_id
      WHERE ${whereSql}
      ORDER BY ra.created_at DESC
      LIMIT ? OFFSET ?`,
    [...params, filters.limit, offset]
  );

  return { items, page: filters.page, limit: filters.limit, total };
}

export async function listPending(page: number, limit: number) {
  const offset = (page - 1) * limit;
  const [countRows] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS total FROM role_assignments WHERE status = 'pending'"
  );
  const total = Number(countRows[0].total);
  const [items] = await pool.execute<RowDataPacket[]>(
    `SELECT ra.id, ra.role, ra.scope_type, ra.scope_id, ra.created_at,
            u.name AS candidate_name, u.phone AS candidate_phone,
            proposer.name AS proposer_name,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            un.name_bn AS union_bn, un.name_en AS union_en
       FROM role_assignments ra
       JOIN users u ON u.id = ra.user_id
       LEFT JOIN users proposer ON proposer.id = ra.proposed_by
       LEFT JOIN districts d ON ra.scope_type = 'district' AND d.id = ra.scope_id
       LEFT JOIN upazilas up ON ra.scope_type = 'upazila' AND up.id = ra.scope_id
       LEFT JOIN unions un ON ra.scope_type = 'union' AND un.id = ra.scope_id
      WHERE ra.status = 'pending'
      ORDER BY ra.created_at ASC
      LIMIT ? OFFSET ?`,
    [limit, offset]
  );
  return { items, page, limit, total };
}

export async function searchCandidates(actorId: number, q: string, page: number, limit: number) {
  const actorAssignments = await getActiveAssignments(actorId);
  const { applyScopeFilter } = await import('./scope.service');
  const { fragment, params } = applyScopeFilter(actorAssignments, 'u');
  const offset = (page - 1) * limit;
  const like = `%${q}%`;

  const whereSql = `u.deleted_at IS NULL AND u.status = 'active' AND (u.name LIKE ? OR u.phone LIKE ?) AND ${fragment}`;
  const countParams: any[] = [like, like, ...params];

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total
       FROM users u
       LEFT JOIN role_assignments ra ON ra.user_id = u.id AND ra.status = 'active'
      WHERE ${whereSql}`,
    countParams
  );
  const total = Number(countRows[0].total);

  const [items] = await pool.execute<RowDataPacket[]>(
    `SELECT u.id, u.name, u.phone, u.blood_group,
            u.district_id, u.upazila_id, u.union_id,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            un.name_bn AS union_bn, un.name_en AS union_en,
            (ra.id IS NOT NULL) AS has_active_role
       FROM users u
       LEFT JOIN role_assignments ra ON ra.user_id = u.id AND ra.status = 'active'
       LEFT JOIN districts d ON d.id = u.district_id
       LEFT JOIN upazilas up ON up.id = u.upazila_id
       LEFT JOIN unions un ON un.id = u.union_id
      WHERE ${whereSql}
      ORDER BY u.name
      LIMIT ? OFFSET ?`,
    [...countParams, limit, offset]
  );

  return {
    items: items.map((r) => ({ ...r, phone: maskPhone(r.phone) })),
    page,
    limit,
    total
  };
}

export async function myRoles(actorId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT ra.id, ra.role, ra.scope_type, ra.scope_id, ra.status,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            un.name_bn AS union_bn, un.name_en AS union_en
       FROM role_assignments ra
       LEFT JOIN districts d ON ra.scope_type = 'district' AND d.id = ra.scope_id
       LEFT JOIN upazilas up ON ra.scope_type = 'upazila' AND up.id = ra.scope_id
       LEFT JOIN unions un ON ra.scope_type = 'union' AND un.id = ra.scope_id
      WHERE ra.user_id = ? AND ra.status IN ('active', 'pending')
      ORDER BY FIELD(ra.status, 'active', 'pending'), ra.id`,
    [actorId]
  );
  return rows;
}
