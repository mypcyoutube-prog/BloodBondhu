import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import cron from 'node-cron';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { writeAudit } from '../audit/audit';
import { notify } from '../notifications/notify';

const LOCK_NAME = 'escalation_job';

async function moderatorIdsForArea(
  scopeType: 'upazila' | 'district',
  scopeId: number
): Promise<number[]> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT DISTINCT user_id FROM role_assignments
      WHERE status = 'active' AND scope_type = ? AND scope_id = ? AND role IN ('upazila_mod', 'district_leader', 'district_assistant')`,
    [scopeType, scopeId]
  );
  return rows.map((r) => Number(r.user_id));
}

async function escalateOnce(
  fromLevel: 'union' | 'upazila',
  afterMinutes: number,
  nextLevel: 'upazila' | 'district'
): Promise<number> {
  const [candidates] = await pool.execute<RowDataPacket[]>(
    `SELECT id, district_id, upazila_id, union_id FROM blood_requests
      WHERE status = 'active' AND escalated_level = ?
        AND updated_at < DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
    [fromLevel, afterMinutes]
  );

  let escalated = 0;
  for (const req of candidates) {
    let targetLevel = nextLevel;
    let notifyScope: Array<{ scopeType: 'upazila' | 'district'; scopeId: number }> = [];

    if (nextLevel === 'upazila') {
      const upazilaMods = await moderatorIdsForArea('upazila', Number(req.upazila_id));
      if (upazilaMods.length === 0) {
        // Empty level: skip straight to district.
        targetLevel = 'district';
      } else {
        notifyScope = [{ scopeType: 'upazila', scopeId: Number(req.upazila_id) }];
      }
    }

    if (targetLevel === 'district') {
      notifyScope = [{ scopeType: 'district', scopeId: Number(req.district_id) }];
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE blood_requests SET escalated_level = ?, last_moderation_at = NOW()
        WHERE id = ? AND status = 'active' AND escalated_level = ?`,
      [targetLevel, req.id, fromLevel]
    );
    if (Number(result.affectedRows) === 0) continue;
    escalated += 1;

    await writeAudit({
      actorType: 'system',
      action: 'request.escalated',
      targetType: 'blood_request',
      targetId: Number(req.id),
      details: { from: fromLevel, to: targetLevel }
    });

    for (const scope of notifyScope) {
      const mods = await moderatorIdsForArea(scope.scopeType, scope.scopeId);
      if (mods.length === 0) continue;
      await notify(mods, {
        type: 'REQUEST_ESCALATED',
        title: 'রক্তের অনুরোধ এস্কেলেট হয়েছে',
        body: 'একটি রক্তের অনুরোধ দীর্ঘ সময় ধরে বিনা সাড়ায় আছে।',
        refType: 'request',
        refId: Number(req.id)
      });
    }
  }

  return escalated;
}

export async function autoCloseExpired(): Promise<number> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE blood_requests SET status = 'closed', closed_reason = 'expired'
      WHERE status = 'active' AND needed_by < DATE_SUB(NOW(), INTERVAL 24 HOUR)`
  );
  const closed = Number(result.affectedRows);
  if (closed > 0) {
    await writeAudit({
      actorType: 'system',
      action: 'request.auto_closed',
      targetType: 'blood_request',
      targetId: null,
      details: { count: closed, reason: 'expired' }
    });
  }
  return closed;
}

/** One idempotent tick; safe to run on multiple instances via GET_LOCK. */
export async function runEscalationTick(): Promise<{ escalated: number; closed: number }> {
  const [lockRows] = await pool.execute<RowDataPacket[]>('SELECT GET_LOCK(?, 0) AS l', [LOCK_NAME]);
  if (Number(lockRows[0].l) !== 1) {
    return { escalated: 0, closed: 0 };
  }
  try {
    const toUpazila = await escalateOnce('union', env.ESCALATE_UNION_MINUTES, 'upazila');
    const toDistrict = await escalateOnce('upazila', env.ESCALATE_UPAZILA_MINUTES, 'district');
    const closed = await autoCloseExpired();
    return { escalated: toUpazila + toDistrict, closed };
  } finally {
    await pool.execute('SELECT RELEASE_LOCK(?) AS l', [LOCK_NAME]);
  }
}

export function startEscalationJob(): void {
  if (env.NODE_ENV === 'test') return;
  cron.schedule('*/5 * * * *', async () => {
    try {
      const result = await runEscalationTick();
      if (result.escalated > 0 || result.closed > 0) {
        logger.info({ ...result }, 'escalation tick');
      }
    } catch (err) {
      logger.error({ err }, 'escalation job failed');
    }
  });
  logger.info('escalation job scheduled every 5 minutes');
}
