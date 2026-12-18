import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import PQueue from 'p-queue';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { sendMulticastChunks } from '../../config/firebase';
import { NotificationType, renderTemplate } from './templates';

export interface NotifyPayload {
  type: string;
  title: string;
  body?: string;
  refType?: string | null;
  refId?: number | null;
  data?: unknown;
}

/* Push delivery is queued so API responses never wait on FCM. */
const queue = new PQueue({ concurrency: 5 });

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

  if (env.NODE_ENV === 'test') {
    return;
  }

  const refIdStr = payload.refId != null ? String(payload.refId) : '';
  const refTypeStr = payload.refType ?? '';
  const dataStr = JSON.stringify({ ...(payload.data as object), ref_type: refTypeStr, ref_id: refIdStr });
  const title = payload.title;
  const body = payload.body ?? '';

  void queue
    .add(() => pushToFcm(ids, { title, body, data: { type: payload.type, ref_type: refTypeStr, ref_id: refIdStr, payload: dataStr } }))
    .catch((err) => logger.warn({ err }, 'FCM queue task failed'));
}

async function pushToFcm(
  userIds: number[],
  message: { title: string; body: string; data: Record<string, string> }
): Promise<void> {
  const placeholders = userIds.map(() => '?').join(',');
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT id, fcm_token, push_enabled, push_prefs
       FROM users WHERE id IN (${placeholders}) AND fcm_token IS NOT NULL`,
    userIds
  );
  const type = String(message.data.type ?? '');
  const allowed = rows.filter((r) => pushWanted(r, type));
  const tokens = [...new Set(allowed.map((r) => String(r.fcm_token)))].filter(Boolean);
  if (tokens.length === 0) return;

  const result = await sendMulticastChunks(tokens, message);
  if (result.invalidTokens.length > 0) {
    const ph = result.invalidTokens.map(() => '?').join(',');
    await pool.query<ResultSetHeader>(
      `UPDATE users SET fcm_token = NULL WHERE fcm_token IN (${ph})`,
      result.invalidTokens
    );
  }
}

/* A user wants the push when push_enabled is on and push_prefs (a JSON map of
   type -> boolean) either has no entry for this type or an explicit true. */
function pushWanted(row: RowDataPacket, type: string): boolean {
  if (row.push_enabled === 0) return false;
  const prefs = row.push_prefs;
  if (!prefs || typeof prefs !== 'object') return true;
  const pref = (prefs as Record<string, unknown>)[type];
  return pref !== false;
}

/* Renders a template per user language and stores one localized notification
   per user, then queues FCM delivery. Never throws to the caller. */
export async function notifyTemplate(
  userIds: number | number[],
  type: NotificationType,
  params: Record<string, string | number> = {},
  refType?: string | null,
  refId?: number | null,
  data?: unknown
): Promise<void> {
  const ids = (Array.isArray(userIds) ? userIds : [userIds]).filter((n) => Number.isFinite(n));
  if (ids.length === 0) return;

  try {
    const placeholders = ids.map(() => '?').join(',');
    const [users] = await pool.query<RowDataPacket[]>(
      `SELECT id, language, fcm_token FROM users WHERE id IN (${placeholders})`,
      ids
    );
    const fallbackLanguage = ids.length === 1 ? (users[0]?.language === 'en' ? 'en' : 'bn') : 'bn';

    const values = ids.map((id) => {
      const u = users.find((r) => Number(r.id) === id);
      const lang = u?.language === 'en' ? 'en' : u?.language === 'bn' ? 'bn' : fallbackLanguage;
      const rendered = renderTemplate(type, lang, params);
      return [
        id,
        type,
        rendered.title,
        rendered.body ?? null,
        refType ?? null,
        refId ?? null,
        data ? JSON.stringify(data) : null
      ];
    });

    await pool.query<ResultSetHeader>(
      `INSERT INTO notifications (user_id, type, title, body, ref_type, ref_id, data)
       VALUES ?`,
      [values]
    );

    const pushUsers = users.filter((u) => u.fcm_token && pushWanted(u, type));
    const tokens = [...new Set(pushUsers.map((u) => String(u.fcm_token)))];
    if (tokens.length === 0 || env.NODE_ENV === 'test') return;
    void queue
      .add(() => pushToFcmTokens(tokens, type, values[0][2] as string, values[0][3] as string, refType, refId))
      .catch((err) => logger.warn({ err }, 'FCM queue task failed'));
  } catch (err) {
    logger.warn({ err, type }, 'notifyTemplate failed (non-fatal)');
  }
}

export async function pushToFcmTokens(
  tokens: string[],
  type: NotificationType,
  title: string,
  body: string,
  refType?: string | null,
  refId?: number | null
): Promise<void> {
  const data: Record<string, string> = {
    type,
    ref_type: refType ?? '',
    ref_id: refId != null ? String(refId) : ''
  };
  const result = await sendMulticastChunks(tokens, { title, body, data });
  if (result.invalidTokens.length > 0) {
    const ph = result.invalidTokens.map(() => '?').join(',');
    await pool.query<ResultSetHeader>(
      `UPDATE users SET fcm_token = NULL WHERE fcm_token IN (${ph})`,
      result.invalidTokens
    );
  }
}
