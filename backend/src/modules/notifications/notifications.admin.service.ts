import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { pushToFcmTokens } from './notify';
import type { NotificationType } from './templates';

export interface SendLogRow extends RowDataPacket {
  id: number;
  user_id: number;
  user_name: string | null;
  user_phone: string | null;
  type: string;
  title: string;
  body: string | null;
  is_read: number;
  created_at: string;
}

export async function sendLog(
  filters: { type?: string; days: number; page: number; limit: number }
): Promise<{ items: SendLogRow[]; total: number }> {
  const offset = (filters.page - 1) * filters.limit;
  const where: string[] = ['n.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)'];
  const params: any[] = [filters.days];
  if (filters.type) {
    where.push('n.type = ?');
    params.push(filters.type);
  }
  const whereSql = where.join(' AND ');
  const [items] = await pool.execute<SendLogRow[]>(
    `SELECT n.id, n.user_id, u.name AS user_name, u.phone AS user_phone,
            n.type, n.title, n.body, n.is_read, n.created_at
       FROM notifications n
       LEFT JOIN users u ON u.id = n.user_id
      WHERE ${whereSql}
      ORDER BY n.created_at DESC, n.id DESC
      LIMIT ? OFFSET ?`,
    [...params, filters.limit, offset]
  );
  const [counts] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM notifications n WHERE ${whereSql}`,
    params
  );
  return { items, total: Number(counts[0]?.total ?? 0) };
}

export interface DeliveryStats {
  by_type: { type: string; sent: number; unread: number }[];
  unread_total: number;
  sent_total: number;
  push_capable_users: number;
  push_disabled_users: number;
}

export async function deliveryStats(days: number): Promise<DeliveryStats> {
  const [byType] = await pool.execute<RowDataPacket[]>(
    `SELECT type,
            COUNT(*) AS sent,
            SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) AS unread
       FROM notifications
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
      GROUP BY type
      ORDER BY sent DESC`,
    [days]
  );
  const [totals] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS sent_total,
            SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) AS unread_total
       FROM notifications
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
    [days]
  );
  const [users] = await pool.execute<RowDataPacket[]>(
    `SELECT SUM(CASE WHEN fcm_token IS NOT NULL AND push_enabled = 1 THEN 1 ELSE 0 END) AS push_capable,
            SUM(CASE WHEN push_enabled = 0 THEN 1 ELSE 0 END) AS push_disabled
       FROM users WHERE deleted_at IS NULL AND status = 'active'`
  );
  return {
    by_type: byType.map((r) => ({
      type: String(r.type),
      sent: Number(r.sent),
      unread: Number(r.unread ?? 0)
    })),
    unread_total: Number(totals[0]?.unread_total ?? 0),
    sent_total: Number(totals[0]?.sent_total ?? 0),
    push_capable_users: Number(users[0]?.push_capable ?? 0),
    push_disabled_users: Number(users[0]?.push_disabled ?? 0)
  };
}

/* Re-sends the FCM push for one stored notification (send-log "Retry"). */
export async function retryPush(notificationId: number): Promise<{ retried: boolean }> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT n.id, n.user_id, n.type, n.title, n.body, u.fcm_token, u.push_enabled
       FROM notifications n
       LEFT JOIN users u ON u.id = n.user_id
      WHERE n.id = ? LIMIT 1`,
    [notificationId]
  );
  const row = rows[0];
  if (!row) throw new AppError(404, 'not_found', 'Notification not found');
  if (!row.fcm_token || row.push_enabled === 0) return { retried: false };
  await pushToFcmTokens(
    [String(row.fcm_token)],
    row.type as NotificationType,
    String(row.title),
    String(row.body ?? ''),
    row.ref_type ?? null,
    row.ref_id ?? null
  );
  return { retried: true };
}
