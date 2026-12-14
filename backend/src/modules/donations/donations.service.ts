import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { writeAudit } from '../audit/audit';
import { notify } from '../notifications/notify';

export async function recordDonation(
  donorId: number,
  input: { donated_at: string; request_id?: number; notes?: string },
  ip?: string | null
): Promise<{ id: number; new_badges: Array<{ id: number; title_bn: string; title_en: string }> }> {
  if (new Date(input.donated_at) > new Date(new Date().toDateString())) {
    throw new AppError(422, 'invalid_date', 'Donation date cannot be in the future');
  }

  if (input.request_id != null) {
    const [reqRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM blood_requests WHERE id = ? LIMIT 1',
      [input.request_id]
    );
    if (reqRows.length === 0) throw new AppError(404, 'target_not_found', 'Blood request does not exist');
  }

  const conn = await pool.getConnection();
  let donationId: number;
  try {
    await conn.beginTransaction();
    const [result] = await conn.execute<ResultSetHeader>(
      `INSERT INTO donations (donor_id, request_id, donated_at, confirmed, notes)
       VALUES (?, ?, ?, 0, ?)`,
      [donorId, input.request_id ?? null, input.donated_at, input.notes ?? null]
    );
    donationId = result.insertId;
    await conn.execute('UPDATE users SET last_donation_date = ? WHERE id = ?', [
      input.donated_at,
      donorId
    ]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  const newBadges = await grantBadges(donorId);

  await writeAudit({
    actorId: donorId,
    action: 'donation.recorded',
    targetType: 'donation',
    targetId: donationId,
    details: { donated_at: input.donated_at, request_id: input.request_id ?? null },
    ip: ip ?? null
  });

  for (const badge of newBadges) {
    await notify(donorId, {
      type: 'BADGE_EARNED',
      title: 'নতুন ব্যাজ অর্জিত হয়েছে',
      body: `অভিনন্দন! আপনি "${badge.title_bn}" ব্যাজ অর্জন করেছেন।`,
      refType: 'badge',
      refId: badge.id
    });
  }

  // TODO(Part 6): donations linked to a request are marked confirmed when the
  // request owner confirms fulfillment (POST /requests/:id/fulfill).

  return { id: donationId, new_badges: newBadges };
}

export async function grantBadges(
  donorId: number,
  conn?: { execute: (...args: unknown[]) => Promise<unknown> }
): Promise<Array<{ id: number; title_bn: string; title_en: string }>> {
  const runner = conn ?? pool;
  const [countRows] = (await runner.execute(
    'SELECT COUNT(*) AS c FROM donations WHERE donor_id = ?',
    [donorId]
  )) as [RowDataPacket[], unknown];
  const donationCount = Number(countRows[0].c);

  const [earnedRows] = (await runner.execute(
    `SELECT b.id, b.title_bn, b.title_en
       FROM badges b
       LEFT JOIN user_badges ub ON ub.badge_id = b.id AND ub.user_id = ?
      WHERE ub.badge_id IS NULL AND b.donation_count <= ?
        AND b.donation_count > 0`,
    [donorId, donationCount]
  )) as [RowDataPacket[], unknown];

  const newlyEarned = earnedRows.map((r) => ({
    id: Number(r.id),
    title_bn: String(r.title_bn),
    title_en: String(r.title_en)
  }));

  for (const badge of newlyEarned) {
    await runner.execute(
      'INSERT IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)',
      [donorId, badge.id]
    );
  }

  return newlyEarned;
}
