import cron from 'node-cron';
import { ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';
import { logger } from '../../config/logger';

const GRACE_DAYS = 30;

/* Finalizes account deletions once the 30-day grace period is over:
   users who requested deletion get status='removed' + deleted_at set.
   Soft delete only — rows stay for audit; donors search already filters
   deleted_at IS NULL / consent_donor_listing = 0. */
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
  return result.affectedRows ?? 0;
}

export function startDeletionFinalizer(): void {
  // Daily at 03:17 server time.
  cron.schedule('17 3 * * *', async () => {
    try {
      const removed = await finalizeExpiredDeletions();
      if (removed > 0) logger.info({ removed }, 'account deletions finalized');
    } catch (err) {
      logger.error({ err }, 'deletion finalizer failed');
    }
  });
}
