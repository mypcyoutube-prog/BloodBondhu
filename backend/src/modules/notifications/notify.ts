import { ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';

export interface NotifyPayload {
  type: string;
  title: string;
  body?: string;
  refType?: string | null;
  refId?: number | null;
  data?: unknown;
}

/* Stub notification sender (Part 4). Inserts the DB rows; FCM delivery
   is added in Part 7 without changing this call signature. */
export async function notify(userIds: number | number[], payload: NotifyPayload): Promise<void> {
  const ids = Array.isArray(userIds)
    ? [...new Set(userIds)].filter((n) => Number.isFinite(n))
    : [userIds];
  if (ids.length === 0) return;

  const values = ids.map((id) => [
    id,
    payload.type,
    payload.title,
    payload.body ?? null,
    payload.refType ?? null,
    payload.refId ?? null,
    payload.data ? JSON.stringify(payload.data) : null
  ]);

  await pool.query<ResultSetHeader>(
    `INSERT INTO notifications (user_id, type, title, body, ref_type, ref_id, data)
     VALUES ?`,
    [values]
  );
}
