import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import cron from 'node-cron';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { notifyTemplate } from '../notifications/notify';
import { BLOOD_GROUPS } from '../requests/requests.constants';

async function withLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    const [got] = await conn.query<RowDataPacket[]>('SELECT GET_LOCK(?, 0) AS l', [name]);
    if (Number((got[0] as { l: number }).l) !== 1) return undefined as T;
    await fn();
    return await fn();
  } finally {
    await conn.query('SELECT RELEASE_LOCK(?)', [name]);
    conn.release();
  }
}

/* Daily 09:00 Asia/Dhaka: donors whose gap days land exactly today and who
   consented to notifications get a "you can donate again" reminder. */
export async function runDonationReminderTick(): Promise<number> {
  return withLock('reminder_donation_job', async () => {
    const femaleGap = env.FEMALE_GAP_DAYS ?? null;
    const gapClause =
      femaleGap !== null
        ? `(u.last_donation_date = CASE WHEN u.gender = 'female' THEN DATE_SUB(CURDATE(), INTERVAL ? DAY) ELSE DATE_SUB(CURDATE(), INTERVAL ? DAY) END)`
        : 'u.last_donation_date = DATE_SUB(CURDATE(), INTERVAL ? DAY)';
    const gapParams = femaleGap !== null ? [femaleGap, env.DONATION_GAP_DAYS] : [env.DONATION_GAP_DAYS];

    const [users] = await pool.query<RowDataPacket[]>(
      `SELECT u.id FROM users u
        WHERE u.status = 'active'
          AND u.consent_notifications = 1
          AND u.last_donation_date IS NOT NULL
          AND ${gapClause}`,
      gapParams
    );
    const ids = users.map((u) => Number(u.id));
    if (ids.length === 0) return 0;
    await notifyTemplate(ids, 'DONATION_REMINDER', {}, null, null);
    logger.info({ count: ids.length }, 'DONATION_REMINDER sent');
    return ids.length;
  });
}

/* Weekly: moderators with no recorded action in the last 14 days are reported
   to their superior roles and to super_admin. */
export async function runInactiveModeratorsTick(): Promise<number> {
  return withLock('reminder_inactive_job', async () => {
    const [inactive] = await pool.query<RowDataPacket[]>(
      `SELECT ra.user_id, ra.role, ra.scope_type, ra.scope_id
         FROM role_assignments ra
        WHERE ra.status = 'active'
          AND ra.role <> 'super_admin'
          AND NOT EXISTS (
                SELECT 1 FROM audit_logs a
                 WHERE a.actor_id = ra.user_id
                   AND a.created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY))
          AND ra.created_at < DATE_SUB(NOW(), INTERVAL 14 DAY)`
    );
    if (inactive.length === 0) return 0;

    const [supers] = await pool.query<RowDataPacket[]>(
      `SELECT ra.user_id FROM role_assignments ra
        WHERE ra.status = 'active' AND ra.role = 'super_admin'`
    );
    const superIds = supers.map((s) => Number(s.user_id));

    let notified = 0;
    for (const mod of inactive) {
      const superiorConditions: string[] = [];
      const superiorParams: unknown[] = [];
      if (mod.scope_type === 'district') {
        superiorConditions.push("(ra.role = 'super_admin')");
      } else if (mod.scope_type === 'upazila') {
        superiorConditions.push("(ra.role = 'district_leader' AND ra.scope_id = ?)");
        superiorParams.push(mod.scope_id);
        superiorConditions.push("(ra.role = 'super_admin')");
      } else {
        superiorConditions.push("(ra.role = 'upazila_mod' AND ra.scope_id = ?)");
        superiorParams.push(mod.scope_id);
        superiorConditions.push("(ra.role = 'super_admin')");
      }
      const [supRows] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT ra.user_id FROM role_assignments ra
          WHERE ra.status = 'active' AND (${superiorConditions.join(' OR ')})`,
        superiorParams
      );
      const recipients = [...new Set([...supRows.map((r) => Number(r.user_id)), ...superIds])];
      if (recipients.length === 0) continue;
      await notifyTemplate(recipients, 'REQUEST_ESCALATED', { area: `${mod.role} #${mod.scope_id}` }, 'user', Number(mod.user_id), {
        kind: 'inactive_moderator',
        moderator_id: Number(mod.user_id),
        role: mod.role
      });
      notified += 1;
    }
    logger.info({ inactive: inactive.length }, 'inactive moderator report sent');
    return notified;
  });
}

/* Weekly: for every upazila x blood group, if the count of available eligible
   donors drops below SHORTAGE_THRESHOLD, alert the upazila mods. */
export async function runShortageTick(): Promise<number> {
  return withLock('reminder_shortage_job', async () => {
    const femaleGap = env.FEMALE_GAP_DAYS ?? null;
    const eligible =
      femaleGap !== null
        ? "(u.last_donation_date IS NULL OR u.last_donation_date <= DATE_SUB(CURDATE(), INTERVAL CASE WHEN u.gender = 'female' THEN ? ELSE ? END DAY))"
        : '(u.last_donation_date IS NULL OR u.last_donation_date <= DATE_SUB(CURDATE(), INTERVAL ? DAY))';
    const gapParams = femaleGap !== null ? [femaleGap, env.DONATION_GAP_DAYS] : [env.DONATION_GAP_DAYS];

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT u.upazila_id, u.blood_group, COUNT(*) AS c
         FROM users u
        WHERE u.status = 'active' AND u.is_available = 1 AND u.upazila_id IS NOT NULL
          AND ${eligible}
        GROUP BY u.upazila_id, u.blood_group`,
      gapParams
    );
    void rows;

    const [mods] = await pool.query<RowDataPacket[]>(
      `SELECT ra.user_id, ra.scope_id FROM role_assignments ra
        WHERE ra.status = 'active' AND ra.role = 'upazila_mod'`
    );
    if (mods.length === 0) return 0;

    const byUpazila = new Map<number, Map<string, number>>();
    for (const r of rows) {
      const up = Number(r.upazila_id);
      if (!byUpazila.has(up)) byUpazila.set(up, new Map());
      byUpazila.get(up)!.set(String(r.blood_group), Number(r.c));
    }

    let alerted = 0;
    for (const mod of mods) {
      const upId = Number(mod.scope_id);
      const counts = byUpazila.get(upId);
      const shortages = BLOOD_GROUPS.filter((g) => (counts?.get(g) ?? 0) < env.SHORTAGE_THRESHOLD);
      if (shortages.length === 0) continue;
      await notifyTemplate(
        [Number(mod.user_id)],
        'REQUEST_ESCALATED',
        { area: `upazila #${upId}` },
        'shortage',
        upId,
        { kind: 'shortage_alert', upazila_id: upId, blood_groups: shortages, threshold: env.SHORTAGE_THRESHOLD }
      );
      alerted += 1;
      if (alerted >= env.SHORTAGE_MAX_PER_RUN) break;
    }
    logger.info({ alerted }, 'shortage alerts sent');
    return alerted;
  });
}

export function startReminderJobs(): void {
  if (env.NODE_ENV === 'test') return;
  cron.schedule('0 9 * * *', () => {
    runDonationReminderTick().catch((err) => logger.error({ err }, 'donation reminder job failed'));
  }, { timezone: 'Asia/Dhaka' });
  cron.schedule('0 10 * * 6', () => {
    runInactiveModeratorsTick().catch((err) => logger.error({ err }, 'inactive moderator job failed'));
    runShortageTick().catch((err) => logger.error({ err }, 'shortage job failed'));
  }, { timezone: 'Asia/Dhaka' });
  cron.schedule('15 * * * *', () => {
    runNoticesExpiryTick().catch((err) => logger.error({ err }, 'notice expiry job failed'));
  }, { timezone: 'Asia/Dhaka' });
  logger.info('Reminder jobs scheduled (daily 09:00, weekly Saturday 10:00, hourly notice expiry Asia/Dhaka)');
}

/* Hourly: published notices past their expires_at are marked expired. */
export async function runNoticesExpiryTick(): Promise<number> {
  return withLock('notice_expiry_job', async () => {
    const [result] = await pool.query<ResultSetHeader>(
      "UPDATE notices SET status = 'expired' WHERE status = 'published' AND expires_at IS NOT NULL AND expires_at <= NOW()"
    );
    const count = result.affectedRows ?? 0;
    if (count > 0) logger.info({ count }, 'notices marked expired');
    return count;
  });
}
