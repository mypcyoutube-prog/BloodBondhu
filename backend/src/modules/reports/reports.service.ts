import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { Assignment } from '../roles/roles.constants';
import { applyScopeFilter } from '../roles/scope.service';
import { writeAudit } from '../audit/audit';
import { notify, notifyTemplate } from '../notifications/notify';

export interface ReportRow extends RowDataPacket {
  id: number;
  reporter_id: number;
  target_type: 'blood_request' | 'user' | 'hospital' | 'event';
  target_id: number;
  reason: string;
  details: string | null;
  status: 'pending' | 'reviewed' | 'dismissed';
  reviewed_by: number | null;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
}

const TARGET_AREA_SELECT = `
  SELECT r.*,
         CASE r.target_type
           WHEN 'blood_request' THEN br.district_id
           WHEN 'user' THEN tu.district_id
           WHEN 'hospital' THEN h.district_id
           WHEN 'event' THEN e.district_id
         END AS district_id,
         CASE r.target_type
           WHEN 'blood_request' THEN br.upazila_id
           WHEN 'user' THEN tu.upazila_id
           WHEN 'hospital' THEN h.upazila_id
           WHEN 'event' THEN e.upazila_id
         END AS upazila_id,
         CASE r.target_type
           WHEN 'blood_request' THEN br.union_id
           WHEN 'user' THEN tu.union_id
           WHEN 'hospital' THEN h.union_id
           WHEN 'event' THEN e.union_id
         END AS union_id
    FROM reports r
    LEFT JOIN blood_requests br ON r.target_type = 'blood_request' AND br.id = r.target_id
    LEFT JOIN users tu ON r.target_type = 'user' AND tu.id = r.target_id
    LEFT JOIN hospitals h ON r.target_type = 'hospital' AND h.id = r.target_id
    LEFT JOIN events e ON r.target_type = 'event' AND e.id = r.target_id`;

export async function listReports(
  assignments: Assignment[],
  status: string,
  page: number,
  limit: number
): Promise<{ items: ReportRow[]; total: number }> {
  const scope = applyScopeFilter(assignments, 't');
  const offset = (page - 1) * limit;
  const [items] = await pool.query<RowDataPacket[]>(
    `SELECT * FROM (${TARGET_AREA_SELECT}) t WHERE t.status = ? AND ${scope.fragment}
      ORDER BY t.created_at ASC LIMIT ? OFFSET ?`,
    [status, ...scope.params, limit, offset]
  );
  const [totals] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS c FROM (${TARGET_AREA_SELECT}) t WHERE t.status = ? AND ${scope.fragment}`,
    [status, ...scope.params]
  );
  return { items: items as ReportRow[], total: Number(totals[0].c) };
}

async function loadReport(reportId: number): Promise<ReportRow> {
  const [rows] = await pool.execute<ReportRow[]>(`${TARGET_AREA_SELECT} WHERE r.id = ?`, [reportId]);
  if (!rows[0]) throw new AppError(404, 'not_found', 'Report not found');
  return rows[0];
}

export async function reviewReport(
  moderatorId: number,
  assignments: Assignment[],
  reportId: number,
  action: 'dismiss' | 'hide_request' | 'suspend_user' | 'escalate',
  note: string | undefined,
  ip?: string
): Promise<ReportRow> {
  const report = await loadReport(reportId);

  const itemArea = {
    district_id: report.district_id,
    upazila_id: report.upazila_id,
    union_id: report.union_id
  };
  if (
    itemArea.district_id != null &&
    !assignments.some(
      (a) =>
        a.scope_type === 'country' ||
        (a.scope_type === 'district' && a.scope_id === itemArea.district_id) ||
        (a.scope_type === 'upazila' && a.scope_id === itemArea.upazila_id) ||
        (a.scope_type === 'union' && a.scope_id === itemArea.union_id)
    )
  ) {
    throw new AppError(403, 'OUT_OF_SCOPE', 'This report is outside your moderation scope');
  }

  if (action === 'hide_request') {
    if (report.target_type !== 'blood_request') {
      throw new AppError(422, 'invalid_state', 'hide_request applies only to blood requests');
    }
    await pool.execute<ResultSetHeader>("UPDATE blood_requests SET status = 'hidden' WHERE id = ? AND status = 'active'", [
      report.target_id
    ]);
    await writeAudit({
      actorId: moderatorId,
      action: 'request.hidden_from_report',
      targetType: 'blood_request',
      targetId: report.target_id,
      details: { report_id: report.id, note },
      ip
    });
    const [owner] = await pool.execute<RowDataPacket[]>('SELECT requester_id FROM blood_requests WHERE id = ?', [
      report.target_id
    ]);
    if (owner[0]) {
      await notifyTemplate([Number(owner[0].requester_id)], 'REQUEST_HIDDEN', { reason: note ?? '' }, 'request', report.target_id);
    }
  } else if (action === 'suspend_user') {
    if (report.target_type !== 'user') {
      throw new AppError(422, 'invalid_state', 'suspend_user applies only to user reports');
    }
    await pool.execute<ResultSetHeader>(
      "UPDATE users SET status = 'suspended', suspended_reason = ? WHERE id = ? AND status = 'active'",
      [note ?? null, report.target_id]
    );
    await writeAudit({
      actorId: moderatorId,
      action: 'user.suspended_from_report',
      targetType: 'user',
      targetId: report.target_id,
      details: { report_id: report.id, note },
      ip
    });
    await notifyTemplate([report.target_id], 'SUSPENDED', { reason: note ?? '' });
  } else if (action === 'escalate') {
    const [mods] = await pool.execute<RowDataPacket[]>(
      `SELECT DISTINCT ra.user_id FROM role_assignments ra
        WHERE ra.status = 'active' AND ((ra.role = 'district_leader' AND ra.scope_id = ?) OR ra.role = 'super_admin')`,
      [report.district_id]
    );
    const ids = mods.map((m) => Number(m.user_id));
    if (ids.length > 0) {
      await notifyTemplate(ids, 'REQUEST_ESCALATED', { area: `report #${report.id}` }, 'report', report.id, {
        kind: 'report_escalation',
        report_id: report.id
      });
    }
  }

  const newStatus = action === 'dismiss' ? 'dismissed' : 'reviewed';
  await pool.execute<ResultSetHeader>(
    'UPDATE reports SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = NOW() WHERE id = ?',
    [newStatus, moderatorId, note ?? null, report.id]
  );
  await writeAudit({
    actorId: moderatorId,
    action: `report.${action}`,
    targetType: report.target_type,
    targetId: report.target_id,
    details: { report_id: report.id, note },
    ip
  });

  if (action !== 'escalate') {
    await notify(report.reporter_id, {
      type: 'REQUEST_FULFILLED',
      title: 'রিপোর্ট পর্যালোচিত হয়েছে',
      body: 'আপনার রিপোর্টটি পর্যালোচনা করা হয়েছে। জানানোর জন্য ধন্যবাদ।',
      refType: 'report',
      refId: report.id
    });
  }

  const updated = await pool.execute<ReportRow[]>('SELECT * FROM reports WHERE id = ?', [report.id]);
  return updated[0][0] as ReportRow;
}

export async function reportUser(
  reporterId: number,
  targetUserId: number,
  reason: string,
  details: string | undefined
): Promise<ReportRow> {
  if (reporterId === targetUserId) {
    throw new AppError(422, 'own_request', 'You cannot report yourself');
  }
  const [exists] = await pool.execute<RowDataPacket[]>(
    "SELECT id, status FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1",
    [targetUserId]
  );
  if (!exists[0]) throw new AppError(404, 'not_found', 'User not found');

  try {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
       VALUES (?, 'user', ?, ?, ?)`,
      [reporterId, targetUserId, reason, details ?? null]
    );
    const [rows] = await pool.execute<ReportRow[]>('SELECT * FROM reports WHERE id = ?', [result.insertId]);
    return rows[0] as ReportRow;
  } catch (err: unknown) {
    if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'already_reported', 'You already reported this user');
    }
    throw err;
  }
}

export async function reportHospital(
  reporterId: number,
  hospitalId: number,
  reason: string,
  details: string | undefined
): Promise<ReportRow> {
  const [exists] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM hospitals WHERE id = ? AND is_active = 1 AND is_hidden = 0 LIMIT 1',
    [hospitalId]
  );
  if (!exists[0]) throw new AppError(404, 'not_found', 'Hospital not found');

  try {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
       VALUES (?, 'hospital', ?, ?, ?)`,
      [reporterId, hospitalId, reason, details ?? null]
    );
    const [rows] = await pool.execute<ReportRow[]>('SELECT * FROM reports WHERE id = ?', [result.insertId]);
    return rows[0] as ReportRow;
  } catch (err: unknown) {
    if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'already_reported', 'You already reported this hospital');
    }
    throw err;
  }
}
