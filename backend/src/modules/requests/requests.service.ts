import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { writeAudit } from '../audit/audit';
import { notify } from '../notifications/notify';
import { grantBadges } from '../donations/donations.service';
import { validateLocationHierarchy } from '../users/users.service';
import { isCompatibleDonor } from './requests.constants';
import { notifyAreaModerators, notifyMatchingDonors, RequestRow } from './matching';

const REQUEST_COLUMNS = `id, requester_id, patient_name, blood_group, bags_needed, hospital_id,
  hospital_name, district_id, upazila_id, union_id, note, is_urgent, needed_by, status,
  escalated_level, created_at, fulfilled_at`;

function publicView(row: RequestRow, viewerId?: number | null): Record<string, unknown> {
  return {
    id: row.id,
    requester_id: row.requester_id,
    is_mine: viewerId != null && viewerId === Number(row.requester_id),
    patient_name: row.patient_name,
    blood_group: row.blood_group,
    bags_needed: row.bags_needed,
    hospital_name: row.hospital_name,
    area: { district_id: row.district_id, upazila_id: row.upazila_id, union_id: row.union_id },
    note: row.note,
    is_urgent: row.is_urgent === 1,
    needed_by: row.needed_by,
    status: row.status,
    escalated_level: row.escalated_level,
    has_contact: true,
    created_at: row.created_at
  };
}

async function loadRequest(requestId: number): Promise<RequestRow> {
  const [rows] = await pool.execute<RequestRow[]>(
    `SELECT * FROM blood_requests WHERE id = ? LIMIT 1`,
    [requestId]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'Request does not exist');
  return rows[0];
}

export async function createRequest(
  userId: number,
  input: Record<string, unknown>,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const [userRows] = await pool.execute<RowDataPacket[]>(
    "SELECT status FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1",
    [userId]
  );
  if (!userRows[0]) throw new AppError(404, 'not_found', 'User does not exist');
  if (userRows[0].status === 'suspended') {
    throw new AppError(403, 'account_suspended', 'Suspended accounts cannot create requests');
  }
  if (userRows[0].status === 'removed') {
    throw new AppError(403, 'account_removed', 'This account is removed');
  }

  await validateLocationHierarchy(
    input.district_id as number,
    input.upazila_id as number,
    input.union_id as number | undefined
  );

  const neededBy = new Date(String(input.needed_by));
  if (Number.isNaN(neededBy.getTime()) || neededBy.getTime() <= Date.now()) {
    throw new AppError(422, 'invalid_date', 'needed_by must be in the future');
  }

  const [assignments] = await pool.execute<RowDataPacket[]>(
    "SELECT role FROM role_assignments WHERE user_id = ? AND role = 'super_admin' AND status = 'active' LIMIT 1",
    [userId]
  );
  const isSuper = assignments.length > 0;
  if (!isSuper) {
    const [countRows] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS c FROM blood_requests WHERE requester_id = ? AND created_at >= CURDATE()',
      [userId]
    );
    if (Number(countRows[0].c) >= env.MAX_REQUESTS_PER_DAY) {
      throw new AppError(429, 'request_limit_reached', `You can create at most ${env.MAX_REQUESTS_PER_DAY} requests per day`);
    }
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO blood_requests
       (requester_id, patient_name, blood_group, bags_needed, hospital_id, hospital_name,
        district_id, upazila_id, union_id, contact_phone, note, is_urgent, needed_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ([
      userId,
      input.patient_name ?? null,
      input.blood_group,
      input.bags,
      input.hospital_id ?? null,
      input.hospital_name ?? null,
      input.district_id,
      input.upazila_id,
      input.union_id ?? null,
      input.contact_phone,
      input.note ?? null,
      input.is_urgent ? 1 : 0,
      neededBy
    ] as any[])
  );

  const created = await loadRequest(result.insertId);

  await writeAudit({
    actorId: userId,
    action: 'request.created',
    targetType: 'blood_request',
    targetId: result.insertId,
    details: { blood_group: input.blood_group, bags: input.bags, is_urgent: input.is_urgent },
    ip: ip ?? null
  });

  await notifyMatchingDonors(created);
  await notifyAreaModerators(created, result.insertId);

  return publicView(created, userId);
}

export async function listFeed(
  viewerId: number,
  filters: {
    blood_group?: string;
    district_id?: number;
    upazila_id?: number;
    union_id?: number;
    is_urgent?: boolean;
    status: 'active' | 'fulfilled';
    page: number;
    limit: number;
  }
): Promise<Record<string, unknown>> {
  const where = ['status = ?'];
  const params: any[] = [filters.status];
  if (filters.blood_group) {
    where.push('blood_group = ?');
    params.push(filters.blood_group);
  }
  if (filters.district_id != null) {
    where.push('district_id = ?');
    params.push(filters.district_id);
  }
  if (filters.upazila_id != null) {
    where.push('upazila_id = ?');
    params.push(filters.upazila_id);
  }
  if (filters.union_id != null) {
    where.push('union_id = ?');
    params.push(filters.union_id);
  }
  if (filters.is_urgent !== undefined) {
    where.push('is_urgent = ?');
    params.push(filters.is_urgent ? 1 : 0);
  }
  const whereSql = where.join(' AND ');
  const offset = (filters.page - 1) * filters.limit;

  const [countRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM blood_requests WHERE ${whereSql}`,
    params
  );
  const total = Number(countRows[0].total);

  const [rows] = await pool.execute<RequestRow[]>(
    `SELECT ${REQUEST_COLUMNS} FROM blood_requests
      WHERE ${whereSql}
      ORDER BY is_urgent DESC, created_at DESC
      LIMIT ? OFFSET ?`,
    [...params, filters.limit, offset]
  );

  return {
    items: rows.map((r) => publicView(r, viewerId)),
    page: filters.page,
    limit: filters.limit,
    total
  };
}

export async function getRequestDetail(
  viewerId: number,
  requestId: number
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  const isOwner = Number(row.requester_id) === viewerId;

  if (!isOwner && ['hidden', 'delete_requested', 'deleted'].includes(row.status)) {
    const visible = await moderatorCanSee(viewerId, row);
    if (!visible) throw new AppError(404, 'not_found', 'Request does not exist');
  }
  if (row.status === 'deleted' && !isOwner) {
    const [assignments] = await pool.execute<RowDataPacket[]>(
      "SELECT role FROM role_assignments WHERE user_id = ? AND role = 'super_admin' AND status = 'active' LIMIT 1",
      [viewerId]
    );
    if (assignments.length === 0 && !(await moderatorCanSee(viewerId, row))) {
      throw new AppError(404, 'not_found', 'Request does not exist');
    }
  }

  return publicView(row, viewerId);
}

async function moderatorCanSee(viewerId: number, row: RequestRow): Promise<boolean> {
  const { getActiveAssignments, hasAnyAccess } = await import('../roles/scope.service');
  const assignments = await getActiveAssignments(viewerId);
  return hasAnyAccess(assignments, {
    district_id: Number(row.district_id),
    upazila_id: Number(row.upazila_id),
    union_id: row.union_id == null ? null : Number(row.union_id)
  });
}

export async function listMine(
  userId: number,
  page: number,
  limit: number
): Promise<Record<string, unknown>> {
  const offset = (page - 1) * limit;
  const [countRows] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS total FROM blood_requests WHERE requester_id = ? AND status <> 'deleted'",
    [userId]
  );
  const total = Number(countRows[0].total);
  const [rows] = await pool.execute<RequestRow[]>(
    `SELECT ${REQUEST_COLUMNS} FROM blood_requests
      WHERE requester_id = ? AND status <> 'deleted'
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?`,
    [userId, limit, offset]
  );
  return {
    items: rows.map((r) => ({ ...publicView(r, userId), contact_phone: r.contact_phone })),
    page,
    limit,
    total
  };
}

export async function updateRequest(
  userId: number,
  requestId: number,
  patch: Record<string, unknown>,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  if (Number(row.requester_id) !== userId) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Only the owner can edit this request');
  }
  if (row.status !== 'active') {
    throw new AppError(409, 'invalid_state', 'Only active requests can be edited');
  }

  if (patch.blood_group && patch.blood_group !== row.blood_group) {
    const [responders] = await pool.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS c FROM request_responses WHERE request_id = ? AND status <> 'cancelled'",
      [requestId]
    );
    if (Number(responders[0].c) > 0) {
      throw new AppError(409, 'invalid_state', 'Blood group cannot change after someone responded');
    }
  }

  if (patch.district_id != null || patch.upazila_id != null || patch.union_id != null) {
    await validateLocationHierarchy(
      (patch.district_id as number | undefined) ?? row.district_id,
      (patch.upazila_id as number | undefined) ?? row.upazila_id,
      (patch.union_id as number | undefined | null) ?? row.union_id
    );
  }
  if (patch.needed_by) {
    const neededBy = new Date(String(patch.needed_by));
    if (Number.isNaN(neededBy.getTime()) || neededBy.getTime() <= Date.now()) {
      throw new AppError(422, 'invalid_date', 'needed_by must be in the future');
    }
    patch.needed_by = neededBy;
  }

  const columns = Object.keys(patch).filter((k) => patch[k] !== undefined);
  if (columns.length > 0) {
    const sets = columns.map((c) => `\`${c}\` = ?`).join(', ');
    const values: any[] = columns.map((c) => {
      const v = patch[c];
      return typeof v === 'boolean' ? (v ? 1 : 0) : v;
    });
    await pool.execute(`UPDATE blood_requests SET ${sets} WHERE id = ?`, [...values, requestId]);
  }

  await writeAudit({
    actorId: userId,
    action: 'request.updated',
    targetType: 'blood_request',
    targetId: requestId,
    details: { fields: columns },
    ip: ip ?? null
  });

  const updated = await loadRequest(requestId);
  return { ...publicView(updated, userId), contact_phone: updated.contact_phone };
}

export async function fulfillRequest(
  userId: number,
  requestId: number,
  donorIds: number[],
  ip?: string | null
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  if (Number(row.requester_id) !== userId) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Only the owner can fulfill this request');
  }
  if (row.status !== 'active') {
    throw new AppError(409, 'invalid_state', 'Only active requests can be fulfilled');
  }

  let confirmedDonors: number[] = [];
  if (donorIds.length > 0) {
    const [placeholders] = [donorIds.map(() => '?').join(',')];
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT donor_id FROM request_responses
        WHERE request_id = ? AND donor_id IN (${placeholders}) AND status = 'pending'`,
      [requestId, ...donorIds]
    );
    confirmedDonors = rows.map((r) => Number(r.donor_id));

    for (const donorId of confirmedDonors) {
      await pool.execute(
        "UPDATE request_responses SET status = 'confirmed' WHERE request_id = ? AND donor_id = ?",
        [requestId, donorId]
      );
      await pool.execute(
        `INSERT INTO donations (donor_id, request_id, donated_at, confirmed, district_id, upazila_id)
         SELECT ?, ?, CURDATE(), 1, ?, ?
          WHERE NOT EXISTS (
            SELECT 1 FROM donations WHERE request_id = ? AND donor_id = ?
          )`,
        [donorId, requestId, row.district_id, row.upazila_id, requestId, donorId]
      );
      await pool.execute('UPDATE users SET last_donation_date = CURDATE() WHERE id = ?', [donorId]);
      await grantBadges(donorId);
      await notify(donorId, {
        type: 'REQUEST_FULFILLED',
        title: 'রক্তদান নিশ্চিত হয়েছে',
        body: 'রক্তদান সফল হয়েছে। ধন্যবাদ!',
        refType: 'request',
        refId: requestId
      });
    }
  }

  await pool.execute(
    "UPDATE blood_requests SET status = 'fulfilled', fulfilled_at = NOW() WHERE id = ?",
    [requestId]
  );

  await writeAudit({
    actorId: userId,
    action: 'request.fulfilled',
    targetType: 'blood_request',
    targetId: requestId,
    details: { confirmed_donors: confirmedDonors },
    ip: ip ?? null
  });

  return { id: requestId, status: 'fulfilled', confirmed_donors: confirmedDonors };
}

export async function closeRequest(
  userId: number,
  requestId: number,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  if (Number(row.requester_id) !== userId) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Only the owner can close this request');
  }
  if (row.status !== 'active') {
    throw new AppError(409, 'invalid_state', 'Only active requests can be closed');
  }
  await pool.execute("UPDATE blood_requests SET status = 'closed', closed_reason = 'closed_by_owner' WHERE id = ?", [
    requestId
  ]);
  await writeAudit({
    actorId: userId,
    action: 'request.closed',
    targetType: 'blood_request',
    targetId: requestId,
    details: {},
    ip: ip ?? null
  });
  return { id: requestId, status: 'closed' };
}

export async function respondToRequest(
  userId: number,
  requestId: number,
  message: string | undefined,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  if (row.status !== 'active') {
    throw new AppError(409, 'invalid_state', 'Only active requests accept responses');
  }
  if (Number(row.requester_id) === userId) {
    throw new AppError(422, 'own_request', 'You cannot respond to your own request');
  }

  const [donorRows] = await pool.execute<RowDataPacket[]>(
    'SELECT blood_group, gender, last_donation_date, status FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [userId]
  );
  const donor = donorRows[0];
  if (!donor || donor.status !== 'active') {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Your account cannot respond');
  }
  if (env.COMPATIBLE_MATCH === 'true' && !isCompatibleDonor(String(donor.blood_group), row.blood_group)) {
    throw new AppError(422, 'blood_group_incompatible', 'Your blood group is not compatible with this request');
  }
  if (donor.last_donation_date) {
    const gap = donor.gender === 'female' && env.FEMALE_GAP_DAYS ? env.FEMALE_GAP_DAYS : env.DONATION_GAP_DAYS;
    const last = new Date(String(donor.last_donation_date));
    const daysSince = Math.floor((Date.now() - last.getTime()) / 86_400_000);
    if (daysSince < gap) {
      throw new AppError(422, 'not_eligible', `You must wait ${gap} days between donations`);
    }
  }

  try {
    await pool.execute(
      'INSERT INTO request_responses (request_id, donor_id, message) VALUES (?, ?, ?)',
      [requestId, userId, message ?? null]
    );
  } catch (err) {
    if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'already_responded', 'You already responded to this request');
    }
    throw err;
  }

  await writeAudit({
    actorId: userId,
    action: 'request.response_created',
    targetType: 'blood_request',
    targetId: requestId,
    details: {},
    ip: ip ?? null
  });

  await notify(Number(row.requester_id), {
    type: 'REQUEST_RESPONSE',
    title: 'একজন দাতা আসতে রাজি হয়েছেন',
    body: `আপনার ${row.blood_group} রক্তের অনুরোধে একজন দাতা সাড়া দিয়েছেন।`,
    refType: 'request',
    refId: requestId
  });

  return { id: requestId, status: 'responded' };
}

export async function cancelResponse(userId: number, requestId: number): Promise<Record<string, unknown>> {
  const [result] = await pool.execute<ResultSetHeader>(
    "DELETE FROM request_responses WHERE request_id = ? AND donor_id = ? AND status = 'pending'",
    [requestId, userId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, 'not_found', 'You have no pending response for this request');
  }
  await writeAudit({
    actorId: userId,
    action: 'request.response_cancelled',
    targetType: 'blood_request',
    targetId: requestId,
    details: {}
  });
  return { id: requestId, status: 'response_cancelled' };
}

export async function listResponders(
  viewerId: number,
  requestId: number
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  const isOwner = Number(row.requester_id) === viewerId;
  if (!isOwner && !(await moderatorCanSee(viewerId, row))) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Only the owner or scope moderators can see responders');
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT rr.id, rr.donor_id, rr.status AS response_status, rr.created_at,
            u.name, u.blood_group,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            un.name_bn AS union_bn, un.name_en AS union_en
       FROM request_responses rr
       JOIN users u ON u.id = rr.donor_id
       LEFT JOIN districts d ON d.id = u.district_id
       LEFT JOIN upazilas up ON up.id = u.upazila_id
       LEFT JOIN unions un ON un.id = u.union_id
      WHERE rr.request_id = ? AND rr.status <> 'cancelled'
      ORDER BY rr.created_at ASC`,
    [requestId]
  );

  return { items: rows, total: rows.length, is_owner: isOwner };
}

export async function reportRequest(
  userId: number,
  requestId: number,
  reason: string,
  details: string | undefined,
  ip?: string | null
): Promise<Record<string, unknown>> {
  const row = await loadRequest(requestId);
  if (['deleted'].includes(row.status)) {
    throw new AppError(404, 'not_found', 'Request does not exist');
  }

  try {
    await pool.execute(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
       VALUES (?, 'blood_request', ?, ?, ?)`,
      [userId, requestId, reason, details ?? null]
    );
  } catch (err) {
    if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'already_reported', 'You already reported this request');
    }
    throw err;
  }

  await pool.execute(
    'UPDATE blood_requests SET reported_count = reported_count + 1 WHERE id = ?',
    [requestId]
  );

  const [after] = await pool.execute<RowDataPacket[]>(
    'SELECT reported_count, status FROM blood_requests WHERE id = ?',
    [requestId]
  );
  const reportedCount = Number(after[0].reported_count);

  if (reportedCount >= env.REPORT_THRESHOLD && after[0].status === 'active') {
    await pool.execute(
      "UPDATE blood_requests SET status = 'hidden', hidden_reason = 'auto_hidden_reports', hidden_by = NULL WHERE id = ?",
      [requestId]
    );
    await writeAudit({
      actorType: 'system',
      action: 'request.auto_hidden',
      targetType: 'blood_request',
      targetId: requestId,
      details: { reason: 'report_threshold_reached', reported_count: reportedCount },
      ip: ip ?? null
    });
    await notifyAreaModerators({ ...row, status: 'hidden' }, requestId);
  }

  await writeAudit({
    actorId: userId,
    action: 'request.reported',
    targetType: 'blood_request',
    targetId: requestId,
    details: { reason },
    ip: ip ?? null
  });

  return { id: requestId, reported_count: reportedCount };
}

export interface RequestContactResult {
  phone: string;
  logged: boolean;
}

/**
 * Reveals the requester's contact phone for a request.
 * - The owner gets their own number without a reveal row.
 * - Everyone else: active users only, per-user daily cap (scope moderators
 *   are exempt from the cap but still logged, same as donor reveals).
 */
export async function revealRequesterContact(
  callerId: number,
  requestId: number
): Promise<RequestContactResult> {
  const row = await loadRequest(requestId);
  if (row.status === 'deleted') {
    throw new AppError(404, 'not_found', 'Request does not exist');
  }

  if (Number(row.requester_id) === callerId) {
    return { phone: String(row.contact_phone), logged: false };
  }

  const [requesterRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, phone, district_id, upazila_id, union_id, status
       FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
    [row.requester_id]
  );
  const requester = requesterRows[0];
  if (!requester || requester.status !== 'active') {
    throw new AppError(404, 'not_found', 'Requester is not available');
  }

  const { getActiveAssignments, hasAnyAccess } = await import('../roles/scope.service');
  const assignments = await getActiveAssignments(callerId);
  const isScopeModerator = hasAnyAccess(assignments, {
    district_id: Number(requester.district_id),
    upazila_id: requester.upazila_id == null ? null : Number(requester.upazila_id),
    union_id: requester.union_id == null ? null : Number(requester.union_id)
  });

  if (!isScopeModerator) {
    const [countRows] = await pool.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS c FROM contact_reveals WHERE caller_id = ? AND created_at >= CURDATE()',
      [callerId]
    );
    if (Number(countRows[0].c) >= env.MAX_CONTACT_REVEALS_PER_DAY) {
      throw new AppError(429, 'reveal_limit_reached', 'Daily contact reveal limit reached. Try again tomorrow.');
    }
  }

  await pool.execute('INSERT INTO contact_reveals (caller_id, donor_id) VALUES (?, ?)', [
    callerId,
    row.requester_id
  ]);

  return { phone: String(row.contact_phone), logged: true };
}
