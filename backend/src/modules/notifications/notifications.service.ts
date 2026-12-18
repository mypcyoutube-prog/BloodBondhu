import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';

export interface NotificationRow extends RowDataPacket {
  id: number;
  user_id: number;
  type: string;
  title: string;
  body: string | null;
  ref_type: string | null;
  ref_id: number | null;
  data: string | null;
  is_read: number;
  read_at: string | null;
  created_at: string;
}

export async function listForUser(
  userId: number,
  page: number,
  limit: number,
  filters: { unread?: boolean; type?: string } = {}
): Promise<{ items: NotificationRow[]; total: number; unread: number }> {
  const offset = (page - 1) * limit;
  const where: string[] = ['user_id = ?'];
  const params: any[] = [userId];
  if (filters.unread) {
    where.push('is_read = 0');
  }
  if (filters.type) {
    where.push('type = ?');
    params.push(filters.type);
  }
  const whereSql = where.join(' AND ');
  const [items] = await pool.execute<NotificationRow[]>(
    `SELECT id, type, title, body, ref_type, ref_id, data, is_read, read_at, created_at
       FROM notifications
      WHERE ${whereSql}
      ORDER BY created_at DESC, id DESC
      LIMIT ? OFFSET ?`,
    [...params, limit, offset] as any[]
  );
  const [counts] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) AS unread
       FROM notifications WHERE user_id = ?`,
    [userId]
  );
  return {
    items,
    total: Number(counts[0]?.total ?? 0),
    unread: Number(counts[0]?.unread ?? 0)
  };
}

export async function markRead(userId: number, notificationId: number): Promise<boolean> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE notifications SET is_read = 1, read_at = NOW()
      WHERE id = ? AND user_id = ? AND is_read = 0`,
    [notificationId, userId]
  );
  return result.affectedRows > 0;
}

export async function markAllRead(userId: number): Promise<number> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE notifications SET is_read = 1, read_at = NOW()
      WHERE user_id = ? AND is_read = 0`,
    [userId]
  );
  return result.affectedRows;
}

export async function removeOwn(userId: number, notificationId: number): Promise<boolean> {
  const [result] = await pool.execute<ResultSetHeader>(
    'DELETE FROM notifications WHERE id = ? AND user_id = ?',
    [notificationId, userId]
  );
  return result.affectedRows > 0;
}
