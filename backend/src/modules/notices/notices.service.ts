import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { cacheGet, cacheSet } from '../../utils/cache';
import { Assignment, ROLE_RANK, ScopeLocation } from '../roles/roles.constants';
import { hasAnyAccess, resolveScopeChain } from '../roles/scope.service';
import { applyScopeFilter } from '../roles/scope.service';
import { writeAudit } from '../audit/audit';
import { notify } from '../notifications/notify';
import { getSetting } from '../settings/settings.service';
import { NOTICE_SCOPE_LEVELS } from './notices.schema';

export interface NoticeRow extends RowDataPacket {
  id: number;
  title: string;
  body: string;
  type: 'general' | 'urgent' | 'event' | 'safety';
  scope_level: 'national' | 'district' | 'upazila' | 'union';
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
  image_url: string | null;
  is_pinned: number;
  display_mode: 'none' | 'banner' | 'ticker';
  status: 'draft' | 'pending_approval' | 'published' | 'rejected' | 'expired' | 'hidden';
  starts_at: string;
  expires_at: string | null;
  created_by: number;
  approved_by: number | null;
  approved_at: string | null;
  reject_reason: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NoticeArea {
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
}

const PUBLIC_CACHE_TTL_MS = 60_000;

function scopeLocationOf(notice: {
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
}): ScopeLocation {
  return resolveScopeChain(notice);
}

/* ---------- cursor helpers (pinned DESC, starts_at DESC, id DESC) ---------- */

interface CursorData {
  p: number;
  t: string;
  id: number;
}

function encodeCursor(notice: Pick<NoticeRow, 'is_pinned' | 'starts_at' | 'id'>): string {
  return Buffer.from(
    JSON.stringify({ p: Number(notice.is_pinned), t: new Date(notice.starts_at).toISOString(), id: Number(notice.id) })
  ).toString('base64url');
}

function decodeCursor(raw: string | undefined): CursorData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<CursorData>;
    if (typeof parsed.p !== 'number' || typeof parsed.t !== 'string' || typeof parsed.id !== 'number') return null;
    return { p: parsed.p, t: parsed.t, id: parsed.id };
  } catch {
    throw new AppError(422, 'invalid_cursor', 'Invalid pagination cursor');
  }
}

const FEED_COLUMNS =
  'id, title, body, type, scope_level, district_id, upazila_id, union_id, image_url, is_pinned, display_mode, status, starts_at, expires_at, created_at';

const LIVE_VISIBLE = `status = 'published' AND deleted_at IS NULL
     AND starts_at <= NOW()
     AND (expires_at IS NULL OR expires_at > NOW())`;

function scopeVisibilitySql(area: NoticeArea): { fragment: string; params: any[] } {
  const parts: string[] = ["scope_level = 'national'"];
  const params: any[] = [];  
  if (area.district_id != null) {
    parts.push("(scope_level = 'district' AND district_id = ?)");
    params.push(area.district_id);
  }
  if (area.upazila_id != null) {
    parts.push("(scope_level = 'upazila' AND upazila_id = ?)");
    params.push(area.upazila_id);
  }
  if (area.union_id != null) {
    parts.push("(scope_level = 'union' AND union_id = ?)");
    params.push(area.union_id);
  }
  return { fragment: `(${parts.join(' OR ')})`, params };
}

function cursorCondition(cursor: CursorData | null): { fragment: string; params: any[] } {
  if (!cursor) return { fragment: '1 = 1', params: [] };
  return {
    fragment: `(is_pinned < ?
      OR (is_pinned = ? AND starts_at < ?)
      OR (is_pinned = ? AND starts_at = ? AND id < ?))`,
    params: [cursor.p, cursor.p, cursor.t, cursor.p, cursor.t, cursor.id]
  };
}

/* ------------------------------- user feed ------------------------------- */

export async function getAreaForUser(userId: number): Promise<NoticeArea> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT district_id, upazila_id, union_id FROM users WHERE id = ? LIMIT 1',
    [userId]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'User not found');
  const u = rows[0];
  return {
    district_id: u.district_id == null ? null : Number(u.district_id),
    upazila_id: u.upazila_id == null ? null : Number(u.upazila_id),
    union_id: u.union_id == null ? null : Number(u.union_id)
  };
}

export async function listForUser(
  area: NoticeArea,
  filters: { type?: string; display?: 'banner' | 'ticker' },
  limit: number,
  cursorRaw?: string
): Promise<{ items: NoticeRow[]; next_cursor: string | null }> {
  const scope = scopeVisibilitySql(area);
  const cursor = decodeCursor(cursorRaw);
  const cursorSql = cursorCondition(cursor);
  const where: string[] = [LIVE_VISIBLE, scope.fragment];
  const params: any[] = [...scope.params];
  if (filters.type) {
    where.push('type = ?');
    params.push(filters.type);
  }
  if (filters.display) {
    where.push('display_mode = ?');
    params.push(filters.display);
  }
  where.push(cursorSql.fragment);
  params.push(...cursorSql.params);
  const [rows] = await pool.query<NoticeRow[]>(
    `SELECT ${FEED_COLUMNS} FROM notices WHERE ${where.join(' AND ')}
      ORDER BY is_pinned DESC, starts_at DESC, id DESC LIMIT ?`,
    [...params, limit + 1]
  );
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  return { items, next_cursor: hasMore && last ? encodeCursor(last) : null };
}

export async function getForUser(id: number, area: NoticeArea): Promise<NoticeRow> {
  const scope = scopeVisibilitySql(area);
  const [rows] = await pool.execute<NoticeRow[]>(
    `SELECT ${FEED_COLUMNS}, updated_at FROM notices
      WHERE id = ? AND ${LIVE_VISIBLE} AND ${scope.fragment} LIMIT 1`,
    [id, ...scope.params]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'Notice not found');
  return rows[0];
}

export async function markRead(userId: number, noticeId: number): Promise<void> {
  const [rows] = await pool.execute<NoticeRow[]>(
    'SELECT id FROM notices WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [noticeId]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'Notice not found');
  await pool.execute<ResultSetHeader>(
    'INSERT IGNORE INTO notice_reads (notice_id, user_id) VALUES (?, ?)',
    [noticeId, userId]
  );
}

export async function unreadCountForUser(userId: number): Promise<number> {
  const area = await getAreaForUser(userId);
  const scope = scopeVisibilitySql(area);
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS c FROM notices n
      WHERE ${LIVE_VISIBLE} AND ${scope.fragment}
        AND NOT EXISTS (SELECT 1 FROM notice_reads r WHERE r.notice_id = n.id AND r.user_id = ?)`,
    [...scope.params, userId]
  );
  return Number(rows[0].c);
}

/* ------------------------------ public feed ------------------------------ */

export async function listPublic(
  districtId: number | undefined,
  limit: number,
  display?: 'none' | 'banner' | 'ticker'
): Promise<{ items: NoticeRow[] }> {
  const key = `public_notices:${districtId ?? 'all'}:${limit}:${display ?? 'all'}`;
  const hit = cacheGet<{ items: NoticeRow[] }>(key);
  if (hit) return hit;
  const where: string[] = [
    LIVE_VISIBLE,
    "scope_level IN ('national', 'district')"
  ];
  const params: any[] = [];
  if (districtId !== undefined) {
    where.push('district_id = ?');
    params.push(districtId);
  }
  if (display) {
    where.push('display_mode = ?');
    params.push(display);
  }
  const [rows] = await pool.query<NoticeRow[]>(
    `SELECT ${FEED_COLUMNS} FROM notices WHERE ${where.join(' AND ')}
      ORDER BY is_pinned DESC, starts_at DESC, id DESC LIMIT ?`,
    [...params, limit]
  );
  const result = { items: rows };
  cacheSet(key, result, PUBLIC_CACHE_TTL_MS);
  return result;
}

/* ------------------------------ scope rules ------------------------------ */

async function validateNoticeArea(data: {
  scope_level: string;
  district_id?: number | null;
  upazila_id?: number | null;
  union_id?: number | null;
}): Promise<NoticeArea> {
  const districtId = data.district_id ?? null;
  const upazilaId = data.upazila_id ?? null;
  const unionId = data.union_id ?? null;

  if (data.scope_level === 'national') {
    if (districtId != null || upazilaId != null || unionId != null) {
      throw new AppError(422, 'invalid_scope', 'National notices cannot have an area');
    }
    return { district_id: null, upazila_id: null, union_id: null };
  }
  if (districtId == null) {
    throw new AppError(422, 'invalid_scope', 'district_id is required for this scope');
  }
  if (data.scope_level === 'district') {
    if (upazilaId != null || unionId != null) {
      throw new AppError(422, 'invalid_scope', 'District notices cannot have upazila or union');
    }
    return { district_id: districtId, upazila_id: null, union_id: null };
  }
  if (upazilaId == null) {
    throw new AppError(422, 'invalid_scope', 'upazila_id is required for this scope');
  }
  const [upa] = await pool.execute<RowDataPacket[]>(
    'SELECT district_id FROM upazilas WHERE id = ? LIMIT 1',
    [upazilaId]
  );
  if (!upa[0]) throw new AppError(404, 'not_found', 'Upazila not found');
  if (Number(upa[0].district_id) !== districtId) {
    throw new AppError(422, 'invalid_scope', 'Upazila does not belong to the district');
  }
  if (data.scope_level === 'upazila') {
    if (unionId != null) {
      throw new AppError(422, 'invalid_scope', 'Upazila notices cannot have a union');
    }
    return { district_id: districtId, upazila_id: upazilaId, union_id: null };
  }
  if (unionId == null) {
    throw new AppError(422, 'invalid_scope', 'union_id is required for union notices');
  }
  const [un] = await pool.execute<RowDataPacket[]>(
    'SELECT upazila_id FROM unions WHERE id = ? LIMIT 1',
    [unionId]
  );
  if (!un[0]) throw new AppError(404, 'not_found', 'Union not found');
  if (Number(un[0].upazila_id) !== upazilaId) {
    throw new AppError(422, 'invalid_scope', 'Union does not belong to the upazila');
  }
  return { district_id: districtId, upazila_id: upazilaId, union_id: unionId };
}

function topAssignment(assignments: Assignment[]): Assignment {
  return assignments.reduce(
    (best, a) => (ROLE_RANK[a.role] > ROLE_RANK[best.role] ? a : best),
    assignments[0]
  );
}

async function pinnedCountInScope(area: NoticeArea, excludeId?: number): Promise<number> {
  const where: string[] = [
    'is_pinned = 1',
    'deleted_at IS NULL',
    "status IN ('published', 'hidden')",
    'district_id <=> ?',
    'upazila_id <=> ?',
    'union_id <=> ?'
  ];
  const params: any[] = [];  
  if (excludeId !== undefined) {
    where.push('id <> ?');
    params.push(excludeId);
  }
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS c FROM notices WHERE ${where.join(' AND ')}`,
    params
  );
  return Number(rows[0].c);
}

async function assertPinCap(area: NoticeArea, excludeId?: number): Promise<void> {
  const max = Number(await getSetting('max_pinned_per_scope')) || 3;
  const count = await pinnedCountInScope(area, excludeId);
  if (count >= max) {
    throw new AppError(422, 'pin_limit', `At most ${max} notices can be pinned per scope`);
  }
}

async function resolveStatus(
  assignments: Assignment[],
  requested: 'draft' | 'published'
): Promise<'draft' | 'pending_approval' | 'published'> {
  if (requested === 'draft') return 'draft';
  const approvalRequired = (await getSetting('notice_approval_required')) === 'true';
  const top = topAssignment(assignments);
  if (!approvalRequired || top.role === 'super_admin') return 'published';
  return 'pending_approval';
}

function requireAreaAccess(assignments: Assignment[], area: NoticeArea): void {
  if (!hasAnyAccess(assignments, resolveScopeChain(area))) {
    throw new AppError(403, 'OUT_OF_SCOPE', 'This area is outside your moderation scope');
  }
}

async function creatorRankOf(userId: number): Promise<number> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT role FROM role_assignments WHERE user_id = ? AND status = 'active'",
    [userId]
  );
  return rows.reduce((max, r) => Math.max(max, ROLE_RANK[r.role as keyof typeof ROLE_RANK] ?? 0), 0);
}

/* -------------------------------- mutations ------------------------------- */

interface WriteData {
  title: string;
  body: string;
  type: string;
  scope_level: string;
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
  image_url: string | null;
  is_pinned: boolean;
  display_mode: 'none' | 'banner' | 'ticker';
  starts_at: Date | null;
  expires_at: Date | null;
}

async function resolveExpiry(data: WriteData): Promise<Date | null> {
  if (data.expires_at) return data.expires_at;
  const days = Number(await getSetting('notice_default_expiry_days')) || 7;
  const base = data.starts_at ?? new Date();
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}

export async function create(
  actor: { id: number; assignments: Assignment[]; ip?: string },
  data: Record<string, unknown>
): Promise<NoticeRow> {
  if (actor.assignments.length === 0) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'No active moderation role');
  }
  const top = topAssignment(actor.assignments);
  const requestedScope = String(data.scope_level);
  if (requestedScope === 'national' && top.role !== 'super_admin') {
    throw new AppError(403, 'OUT_OF_SCOPE', 'Only super_admin can post national notices');
  }
  const area = await validateNoticeArea({
    scope_level: requestedScope,
    district_id: (data.district_id as number | null | undefined) ?? null,
    upazila_id: (data.upazila_id as number | null | undefined) ?? null,
    union_id: (data.union_id as number | null | undefined) ?? null
  });
  requireAreaAccess(actor.assignments, area);

  const write: WriteData = {
    title: String(data.title),
    body: String(data.body),
    type: String(data.type),
    scope_level: requestedScope,
    district_id: area.district_id,
    upazila_id: area.upazila_id,
    union_id: area.union_id,
    image_url: (data.image_url as string | undefined) ?? null,
    is_pinned: Boolean(data.is_pinned),
    display_mode: (data.display_mode as 'none' | 'banner' | 'ticker' | undefined) ?? 'none',
    starts_at: (data.starts_at as Date | undefined) ?? null,
    expires_at: (data.expires_at as Date | null | undefined) ?? null
  };
  if (write.starts_at && write.starts_at.getTime() > Date.now() + 60_000 && write.is_pinned) {
    write.is_pinned = false;
  }
  const status = await resolveStatus(actor.assignments, (data.status as 'draft' | 'published') ?? 'published');
  const expiresAt = await resolveExpiry(write);
  if (write.is_pinned && status === 'published') {
    await assertPinCap(area);
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO notices
       (title, body, type, scope_level, district_id, upazila_id, union_id, image_url,
        is_pinned, display_mode, status, starts_at, expires_at, created_by, approved_by, approved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      write.title,
      write.body,
      write.type,
      write.scope_level,
      write.district_id,
      write.upazila_id,
      write.union_id,
      write.image_url,
      write.is_pinned && status === 'published' ? 1 : 0,
      write.display_mode,
      status,
      write.starts_at ?? new Date(),
      expiresAt,
      actor.id,
      status === 'published' ? actor.id : null,
      status === 'published' ? new Date() : null
    ] as any[]
  );
  const id = Number(result.insertId);
  await writeAudit({
    actorId: actor.id,
    action: 'notice.created',
    targetType: 'notice',
    targetId: id,
    details: { status, type: write.type, scope_level: write.scope_level },
    districtId: write.district_id,
    upazilaId: write.upazila_id,
    unionId: write.union_id,
    ip: actor.ip
  });

  if (status === 'published' && data.send_push !== false) {
    await pushIfUrgent(id);
  }
  const [rows] = await pool.execute<NoticeRow[]>('SELECT * FROM notices WHERE id = ?', [id]);
  return rows[0];
}

export async function getForModerator(
  assignments: Assignment[],
  id: number
): Promise<NoticeRow> {
  const [rows] = await pool.execute<NoticeRow[]>(
    'SELECT * FROM notices WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [id]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'Notice not found');
  requireAreaAccess(assignments, scopeLocationOf(rows[0]));
  return rows[0];
}

export async function adminList(
  assignments: Assignment[],
  filters: {
    status?: string;
    type?: string;
    scope?: string;
    from?: Date;
    to?: Date;
    q?: string;
  },
  page: number,
  limit: number
): Promise<{ items: NoticeRow[]; total: number }> {
  const where: string[] = ['deleted_at IS NULL'];
  const params: any[] = [];  
  if (filters.status) {
    where.push('status = ?');
    params.push(filters.status);
  }
  if (filters.type) {
    where.push('type = ?');
    params.push(filters.type);
  }
  if (filters.scope) {
    where.push('scope_level = ?');
    params.push(filters.scope);
  }
  if (filters.from) {
    where.push('created_at >= ?');
    params.push(filters.from);
  }
  if (filters.to) {
    where.push('created_at <= ?');
    params.push(filters.to);
  }
  if (filters.q) {
    where.push('(title LIKE ? OR body LIKE ?)');
    params.push(`%${filters.q}%`, `%${filters.q}%`);
  }
  const scope = applyScopeFilter(assignments, 'n');
  where.push(scope.fragment);
  params.push(...scope.params);

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const offset = (page - 1) * limit;
  const [items] = await pool.query<NoticeRow[]>(
    `SELECT n.* FROM notices n ${whereSql}
      ORDER BY n.is_pinned DESC, n.created_at DESC, n.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [totals] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS c FROM notices n ${whereSql}`, params);
  return { items, total: Number(totals[0].c) };
}

export async function update(
  actor: { id: number; assignments: Assignment[]; ip?: string },
  id: number,
  data: Record<string, unknown>
): Promise<NoticeRow> {
  const notice = await getForModerator(actor.assignments, id);
  const scopeLevel = (data.scope_level as string | undefined) ?? notice.scope_level;
  const area = await validateNoticeArea({
    scope_level: scopeLevel,
    district_id: (data.district_id as number | null | undefined) ?? notice.district_id,
    upazila_id: (data.upazila_id as number | null | undefined) ?? notice.upazila_id,
    union_id: (data.union_id as number | null | undefined) ?? notice.union_id
  });
  if (scopeLevel !== notice.scope_level) {
    requireAreaAccess(actor.assignments, area);
  }

  const next: WriteData = {
    title: (data.title as string | undefined) ?? notice.title,
    body: (data.body as string | undefined) ?? notice.body,
    type: (data.type as string | undefined) ?? notice.type,
    scope_level: scopeLevel,
    district_id: area.district_id,
    upazila_id: area.upazila_id,
    union_id: area.union_id,
    image_url:
      data.image_url === undefined ? notice.image_url : ((data.image_url as string | null) ?? null),
    is_pinned: data.is_pinned === undefined ? Boolean(notice.is_pinned) : Boolean(data.is_pinned),
    display_mode:
      (data.display_mode as 'none' | 'banner' | 'ticker' | undefined) ?? notice.display_mode ?? 'none',
    starts_at: (data.starts_at as Date | undefined) ?? new Date(notice.starts_at),
    expires_at:
      data.expires_at === undefined ? (notice.expires_at ? new Date(notice.expires_at) : null) : ((data.expires_at as Date | null) ?? null)
  };

  if (next.is_pinned && !notice.is_pinned && notice.status === 'published') {
    await assertPinCap(area, id);
  }

  await pool.execute<ResultSetHeader>(
    `UPDATE notices SET
       title = ?, body = ?, type = ?, scope_level = ?, district_id = ?, upazila_id = ?,
       union_id = ?, image_url = ?, is_pinned = ?, display_mode = ?, starts_at = ?, expires_at = ?
     WHERE id = ?`,
    [
      next.title,
      next.body,
      next.type,
      next.scope_level,
      next.district_id,
      next.upazila_id,
      next.union_id,
      next.image_url,
      next.is_pinned ? 1 : 0,
      next.display_mode,
      next.starts_at,
      next.expires_at,
      id
    ] as any[]
  );

  const wasPublished = notice.status === 'published';
  await writeAudit({
    actorId: actor.id,
    action: 'notice.updated',
    targetType: 'notice',
    targetId: id,
    details: wasPublished
      ? { published_edit: true, previous_title: notice.title, title: next.title }
      : { title: next.title },
    districtId: next.district_id,
    upazilaId: next.upazila_id,
    unionId: next.union_id,
    ip: actor.ip
  });

  const [rows] = await pool.execute<NoticeRow[]>('SELECT * FROM notices WHERE id = ?', [id]);
  return rows[0];
}

export async function setPinned(
  actor: { id: number; assignments: Assignment[]; ip?: string },
  id: number,
  pinned: boolean
): Promise<NoticeRow> {
  const notice = await getForModerator(actor.assignments, id);
  if (pinned) {
    if (notice.status !== 'published') {
      throw new AppError(409, 'invalid_state', 'Only published notices can be pinned');
    }
    await assertPinCap(scopeLocationOf(notice), id);
  }
  await pool.execute<ResultSetHeader>('UPDATE notices SET is_pinned = ? WHERE id = ?', [pinned ? 1 : 0, id]);
  await writeAudit({
    actorId: actor.id,
    action: pinned ? 'notice.pinned' : 'notice.unpinned',
    targetType: 'notice',
    targetId: id,
    districtId: notice.district_id,
    upazilaId: notice.upazila_id,
    unionId: notice.union_id,
    ip: actor.ip
  });
  const [rows] = await pool.execute<NoticeRow[]>('SELECT * FROM notices WHERE id = ?', [id]);
  return rows[0];
}

export async function setHidden(
  actor: { id: number; assignments: Assignment[]; ip?: string },
  id: number,
  hidden: boolean
): Promise<NoticeRow> {
  const notice = await getForModerator(actor.assignments, id);
  if (hidden) {
    if (notice.status !== 'published') {
      throw new AppError(409, 'invalid_state', 'Only published notices can be hidden');
    }
    await pool.execute<ResultSetHeader>("UPDATE notices SET status = 'hidden' WHERE id = ?", [id]);
  } else {
    if (notice.status !== 'hidden') {
      throw new AppError(409, 'invalid_state', 'Only hidden notices can be restored');
    }
    const restored = notice.approved_at ? 'published' : 'pending_approval';
    await pool.execute<ResultSetHeader>('UPDATE notices SET status = ? WHERE id = ?', [restored, id]);
  }
  await writeAudit({
    actorId: actor.id,
    action: hidden ? 'notice.hidden' : 'notice.restored',
    targetType: 'notice',
    targetId: id,
    districtId: notice.district_id,
    upazilaId: notice.upazila_id,
    unionId: notice.union_id,
    ip: actor.ip
  });
  const [rows] = await pool.execute<NoticeRow[]>('SELECT * FROM notices WHERE id = ?', [id]);
  return rows[0];
}

export async function decide(
  actor: { id: number; assignments: Assignment[]; ip?: string },
  id: number,
  decision: 'approved' | 'rejected',
  reason?: string
): Promise<NoticeRow> {
  const notice = await getForModerator(actor.assignments, id);
  if (notice.status !== 'pending_approval') {
    throw new AppError(409, 'invalid_state', 'Only notices pending approval can be reviewed');
  }
  const top = topAssignment(actor.assignments);
  const creatorRank = await creatorRankOf(notice.created_by);
  if (top.role !== 'super_admin' && ROLE_RANK[top.role] <= creatorRank) {
    throw new AppError(403, 'FORBIDDEN_ROLE', 'Only a higher role can review this notice');
  }
  if (decision === 'rejected' && !reason) {
    throw new AppError(422, 'reason_required', 'A reason is required to reject a notice');
  }

  if (decision === 'approved') {
    await pool.execute<ResultSetHeader>(
      "UPDATE notices SET status = 'published', approved_by = ?, approved_at = NOW(), reject_reason = NULL WHERE id = ?",
      [actor.id, id]
    );
  } else {
    await pool.execute<ResultSetHeader>(
      "UPDATE notices SET status = 'rejected', reject_reason = ? WHERE id = ?",
      [reason ?? null, id]
    );
  }
  await writeAudit({
    actorId: actor.id,
    action: decision === 'approved' ? 'notice.approved' : 'notice.rejected',
    targetType: 'notice',
    targetId: id,
    details: { reason },
    districtId: notice.district_id,
    upazilaId: notice.upazila_id,
    unionId: notice.union_id,
    ip: actor.ip
  });

  if (decision === 'approved') {
    await pushIfUrgent(id);
  }
  const [rows] = await pool.execute<NoticeRow[]>('SELECT * FROM notices WHERE id = ?', [id]);
  return rows[0];
}

export async function softDelete(
  actor: { id: number; assignments: Assignment[]; ip?: string },
  id: number,
  reason?: string
): Promise<void> {
  const notice = await getForModerator(actor.assignments, id);
  await pool.execute<ResultSetHeader>('UPDATE notices SET deleted_at = NOW() WHERE id = ?', [id]);
  await writeAudit({
    actorId: actor.id,
    action: 'notice.deleted',
    targetType: 'notice',
    targetId: id,
    details: reason ? { title: notice.title, reason } : { title: notice.title },
    districtId: notice.district_id,
    upazilaId: notice.upazila_id,
    unionId: notice.union_id,
    ip: actor.ip
  });
}

/* ---------------------------- urgent push + cron --------------------------- */

export async function pushIfUrgent(noticeId: number): Promise<boolean> {
  const [rows] = await pool.execute<NoticeRow[]>(
    "SELECT * FROM notices WHERE id = ? AND type = 'urgent' AND status = 'published' AND deleted_at IS NULL LIMIT 1",
    [noticeId]
  );
  const notice = rows[0];
  if (!notice) return false;

  const [dupe] = await pool.execute<RowDataPacket[]>(
    "SELECT id FROM audit_logs WHERE action = 'notice.push' AND target_type = 'notice' AND target_id = ? LIMIT 1",
    [noticeId]
  );
  if (dupe[0]) return false;

  const maxPerDay = Number(await getSetting('max_broadcasts_per_day')) || 3;
  const [today] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS c FROM audit_logs WHERE action = 'notice.push' AND created_at >= CURDATE()"
  );
  if (Number(today[0].c) >= maxPerDay) return false;

  const where: string[] = ["status = 'active'", 'consent_notifications = 1'];
  const params: any[] = [];  
  if (notice.union_id != null) {
    where.push('union_id = ?');
    params.push(notice.union_id);
  } else if (notice.upazila_id != null) {
    where.push('upazila_id = ?');
    params.push(notice.upazila_id);
  } else if (notice.district_id != null) {
    where.push('district_id = ?');
    params.push(notice.district_id);
  }
  const [users] = await pool.query<RowDataPacket[]>(`SELECT id FROM users WHERE ${where.join(' AND ')}`, params);
  const ids = users.map((u) => Number(u.id));
  if (ids.length === 0) return false;

  await notify(ids, {
    type: 'NOTICE_URGENT',
    title: notice.title,
    body: notice.body.slice(0, 180),
    refType: 'notice',
    refId: notice.id
  });
  await writeAudit({
    actorId: null,
    actorType: 'system',
    action: 'notice.push',
    targetType: 'notice',
    targetId: notice.id,
    details: { recipients: ids.length },
    districtId: notice.district_id,
    upazilaId: notice.upazila_id,
    unionId: notice.union_id
  });
  return true;
}

export async function expireDueNotices(): Promise<number> {
  const [result] = await pool.execute<ResultSetHeader>(
    "UPDATE notices SET status = 'expired' WHERE status = 'published' AND expires_at IS NOT NULL AND expires_at <= NOW()"
  );
  return result.affectedRows ?? 0;
}

export const NOTICE_SCOPE_LEVEL_VALUES = NOTICE_SCOPE_LEVELS;
