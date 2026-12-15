import cron from 'node-cron';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { logger } from '../../config/logger';
import { photoStorage } from './photo.service';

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
 * Steps per affected user:
 *  1. status='removed' + deleted_at (soft delete for audit).
 *  2. Stored profile photo file deleted from disk.
 *  3. Personal data scrubbed across every table that references the user
 *     (see the per-statement comments); non-identifying donation statistics
 *     stay. The phone becomes a non-dialable 'removed-<id>' placeholder
 *     (see migration 025) so the original number is free for a new account.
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

  // Accounts finalized by this tick (also covers older removed rows whose
  // photo file was never deleted, e.g. after a failed tick).
  const [finalized] = await pool.execute<RowDataPacket[]>(
    `SELECT id, photo_url FROM users
      WHERE status = 'removed' AND deleted_at IS NOT NULL
        AND phone NOT LIKE 'removed-%'`
  );
  for (const row of finalized) {
    await photoStorage.deleteIfOwned((row.photo_url as string | null) ?? null);
  }

  // Their blood requests keep the area statistics but lose the patient name,
  // note and contact phone (column is NOT NULL: removed-<request id>).
  await pool.execute(
    `UPDATE blood_requests br
        JOIN users u ON u.id = br.requester_id
        SET br.patient_name = NULL,
            br.note = NULL,
            br.contact_phone = CONCAT('removed-', LPAD(br.id, 8, '0'))
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL
        AND br.contact_phone NOT LIKE 'removed-%'`
  );

  // Open requests of the removed account are closed so nobody responds to
  // them anymore; hidden/deleted/fulfilled/closed ones keep their status.
  await pool.execute(
    `UPDATE blood_requests br
        JOIN users u ON u.id = br.requester_id
        SET br.status = 'closed', br.closed_reason = 'requester_account_removed'
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL
        AND br.status IN ('active', 'delete_requested')`
  );

  // Pending responses are cancelled in both directions: responses BY the
  // removed donor, and pending responses TO the removed requester's requests.
  await pool.execute(
    `UPDATE request_responses rr
        JOIN users u ON u.id = rr.donor_id
        SET rr.status = 'cancelled'
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL
        AND rr.status = 'pending'`
  );

  await pool.execute(
    `UPDATE request_responses rr
        JOIN blood_requests br ON br.id = rr.request_id
        JOIN users u ON u.id = br.requester_id
        SET rr.status = 'cancelled'
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL
        AND rr.status = 'pending'`
  );

  // Donor response messages can contain phone numbers or personal notes —
  // scrub them when the responder OR the requester is the removed account.
  await pool.execute(
    `UPDATE request_responses rr
        JOIN users u ON u.id = rr.donor_id
        SET rr.message = NULL
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL
        AND rr.message IS NOT NULL`
  );

  await pool.execute(
    `UPDATE request_responses rr
        JOIN blood_requests br ON br.id = rr.request_id
        JOIN users u ON u.id = br.requester_id
        SET rr.message = NULL
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL
        AND rr.message IS NOT NULL`
  );

  // Reports by the removed user and reports targeting them are dead queue
  // items (the target can no longer be reviewed).
  await pool.execute(
    `DELETE r FROM reports r
        LEFT JOIN users u ON u.id = r.reporter_id
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL
         OR (r.target_type = 'user' AND r.target_id IN (
              SELECT id FROM users WHERE status = 'removed' AND deleted_at IS NOT NULL))`
  );

  await pool.execute(
    `DELETE d FROM delete_requests d
        LEFT JOIN users u ON u.id = d.requested_by
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL
         OR (d.target_type = 'user' AND d.target_id IN (
              SELECT id FROM users WHERE status = 'removed' AND deleted_at IS NOT NULL))`
  );

  // Notifications and per-user event interests only make sense for an
  // active account.
  await pool.execute(
    `DELETE n FROM notifications n
        JOIN users u ON u.id = n.user_id
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL`
  );

  await pool.execute(
    `DELETE ei FROM event_interests ei
        JOIN users u ON u.id = ei.user_id
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL`
  );

  // Contact-reveal links identify who contacted whom.
  await pool.execute(
    `DELETE cr FROM contact_reveals cr
        JOIN users a ON a.id = cr.caller_id
        JOIN users b ON b.id = cr.donor_id
      WHERE (a.status = 'removed' AND a.deleted_at IS NOT NULL)
         OR (b.status = 'removed' AND b.deleted_at IS NOT NULL)`
  );

  // Revoke every session of the removed accounts.
  await pool.execute(
    `DELETE rt FROM refresh_tokens rt
        JOIN users u ON u.id = rt.user_id
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL`
  );

  // Audit rows stay for accountability (action + timestamp), but the free
  // text details and the IP are personal data.
  await pool.execute(
    `UPDATE audit_logs al
        JOIN users u ON u.id = al.actor_id
        SET al.details = NULL, al.ip = NULL
      WHERE u.status = 'removed' AND u.deleted_at IS NOT NULL
        AND (al.details IS NOT NULL OR al.ip IS NOT NULL)`
  );

  // Verification codes are keyed by phone: clear them before the phone is
  // replaced by the removed-<id> placeholder.
  await pool.execute(
    `DELETE oc FROM otp_codes oc
       JOIN users u ON u.phone = oc.phone
      WHERE u.status = 'removed'
        AND u.deleted_at IS NOT NULL
        AND u.phone LIKE '+8801%'`
  );

  // Anonymize the account row itself: identifiers wiped, health flags too;
  // last_donation_date stays (non-identifying donation statistic).
  await pool.execute(
    `UPDATE users
        SET phone = CONCAT('removed-', LPAD(id, 8, '0')),
            name = 'Removed user',
            email = NULL,
            password_hash = NULL,
            photo_url = NULL,
            firebase_uid = NULL,
            fcm_token = NULL,
            address_line = NULL,
            weight_kg = NULL,
            is_diabetic = NULL,
            is_hypertensive = NULL,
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
