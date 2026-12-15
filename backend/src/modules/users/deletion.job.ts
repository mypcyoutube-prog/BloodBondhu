import cron from 'node-cron';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { logger } from '../../config/logger';

const GRACE_DAYS = 30;

/* PM2 cluster guard: only one worker runs the finalizer per tick.
   GET_LOCK is connection-scoped, so a crashed worker releases it. */
async function withLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    const [got] = await conn.query<RowDataPacket[]>('SELECT GET_LOCK(?, 0) AS l', [name]);
    if (Number((got[0] as { l: number }).l) !== 1) return undefined as T;
    return await fn();
  } finally {
    await conn.query('SELECT RELEASE_LOCK(?)', [name]);
    conn.release();
  }
}

/*
 * Finalizes account deletions once the 30-day grace period is over.
 * Idempotent: only rows with deletion_requested_at set, deleted_at NULL and
 * status <> 'removed' are touched, so re-running the tick is a no-op.
 *
 * Two steps per affected user:
 *  1. status='removed' + deleted_at (soft delete for audit).
 *  2. Anonymization: personal identifiers are wiped while non-identifying
 *     donation statistics (donations rows) stay. The phone becomes a
 *     non-dialable 'removed-<id>' placeholder (see migration 025) so the
 *     original number is immediately free for a new account.
 */
export async function finalizeExpiredDeletions(): Promise<number> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE users
        SET status = 'removed', deleted_at = NOW(),
            is_available = 0, consent_donor_listing = 0
      WHERE deletion_requested_at IS NOT NULL
        AND deleted_at IS NULL
        AND status <> 'removed'
        AND deletion_requested_at <= DATE_SUB(NOW(), INTERVAL ${GRACE_DAYS} DAY)`
  );
  const removed = result.affectedRows ?? 0;
  if (removed === 0) return 0;

  // Verification codes are keyed by phone: clear them before the phone is
  // replaced by the removed-<id> placeholder.
  await pool.execute(
    `DELETE oc FROM otp_codes oc
       JOIN users u ON u.phone = oc.phone
      WHERE u.status = 'removed'
        AND u.deleted_at IS NOT NULL
        AND u.phone LIKE '+8801%'`
  );

  await pool.execute(
    `UPDATE users
        SET phone = CONCAT('removed-', LPAD(id, 8, '0')),
            name = 'Removed user',
            email = NULL,
            photo_url = NULL,
            firebase_uid = NULL,
            fcm_token = NULL,
            address_line = NULL,
            weight_kg = NULL,
            last_active_at = NULL,
            suspended_reason = NULL
      WHERE status = 'removed'
        AND deleted_at IS NOT NULL
        AND phone NOT LIKE 'removed-%'`
  );

  return removed;
}

export function startDeletionFinalizer(): void {
  // Daily at 03:17 server time.
  cron.schedule('17 3 * * *', async () => {
    try {
      const removed = await withLock('deletion_finalizer_job', finalizeExpiredDeletions);
      if (removed && removed > 0) logger.info({ removed }, 'account deletions finalized');
    } catch (err) {
      logger.error({ err }, 'deletion finalizer failed');
    }
  });
}
