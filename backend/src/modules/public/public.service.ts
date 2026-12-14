import { z } from 'zod';
import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';

export interface PublicRequestRow {
  id: number;
  blood_group: string;
  bags: number;
  hospital_name: string | null;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  union_bn: string | null;
  union_en: string | null;
  is_urgent: number;
  needed_by: string;
  created_at: string;
  status: string;
}

const PUBLIC_REQUEST_FIELDS = `
  br.id, br.blood_group, br.bags_needed AS bags, br.hospital_name, br.is_urgent,
  br.needed_by, br.created_at, br.status,
  d.name_bn AS district_bn, d.name_en AS district_en,
  u.name_bn AS upazila_bn, u.name_en AS upazila_en,
  un.name_bn AS union_bn, un.name_en AS union_en
`;

function areaJoin(): string {
  return `
    LEFT JOIN districts d ON d.id = br.district_id
    LEFT JOIN upazilas u ON u.id = br.upazila_id
    LEFT JOIN unions un ON un.id = br.union_id
  `;
}

export async function publicRequests(opts: {
  blood_group?: string;
  district_id?: number;
  is_urgent?: boolean;
  page: number;
  limit: number;
}): Promise<{ items: PublicRequestRow[]; total: number }> {
  const where: string[] = ["br.status = 'active'"];
  const params: unknown[] = [];
  if (opts.blood_group) {
    where.push('br.blood_group = ?');
    params.push(opts.blood_group);
  }
  if (opts.district_id) {
    where.push('br.district_id = ?');
    params.push(opts.district_id);
  }
  if (opts.is_urgent) where.push('br.is_urgent = 1');
  const whereSql = where.join(' AND ');
  const [countRows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM blood_requests br WHERE ${whereSql}`,
    params
  );
  const offset = (opts.page - 1) * opts.limit;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT ${PUBLIC_REQUEST_FIELDS} FROM blood_requests br ${areaJoin()}
     WHERE ${whereSql}
     ORDER BY br.is_urgent DESC, br.needed_by ASC, br.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, opts.limit, offset]
  );
  return { items: rows as unknown as PublicRequestRow[], total: Number(countRows[0]?.total ?? 0) };
}

export async function publicRequestDetail(id: number): Promise<PublicRequestRow> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT ${PUBLIC_REQUEST_FIELDS} FROM blood_requests br ${areaJoin()}
     WHERE br.id = ? AND br.status = 'active' LIMIT 1`,
    [id]
  );
  if (rows.length === 0) throw new AppError(404, 'not_found', 'Request not found');
  return rows[0] as unknown as PublicRequestRow;
}

export interface PublicHospitalRow {
  id: number;
  name: string;
  name_bn: string | null;
  type: string;
  map_link: string | null;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
}

export async function publicHospitals(opts: {
  district_id?: number;
  type?: string;
  q?: string;
  page: number;
  limit: number;
}): Promise<{ items: PublicHospitalRow[]; total: number }> {
  const where: string[] = ['h.is_active = 1'];
  const params: unknown[] = [];
  if (opts.district_id) {
    where.push('h.district_id = ?');
    params.push(opts.district_id);
  }
  if (opts.type) {
    where.push('h.type = ?');
    params.push(opts.type);
  }
  if (opts.q) {
    where.push('(h.name_bn LIKE ? OR h.name_en LIKE ?)');
    const like = `%${opts.q}%`;
    params.push(like, like);
  }
  const whereSql = where.join(' AND ');
  const [countRows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM hospitals h WHERE ${whereSql}`,
    params
  );
  const offset = (opts.page - 1) * opts.limit;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT h.id, h.name_en AS name, h.name_bn, h.type, h.map_link,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en
     FROM hospitals h
     LEFT JOIN districts d ON d.id = h.district_id
     LEFT JOIN upazilas up ON up.id = h.upazila_id
     WHERE ${whereSql}
     ORDER BY h.name_bn
     LIMIT ? OFFSET ?`,
    [...params, opts.limit, offset]
  );
  return { items: rows as unknown as PublicHospitalRow[], total: Number(countRows[0]?.total ?? 0) };
}

export interface PublicEventRow {
  id: number;
  title: string;
  description: string | null;
  venue: string | null;
  starts_at: string;
  interest_count: number;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
}

export async function publicEvents(opts: { district_id?: number; days: number }): Promise<PublicEventRow[]> {
  const where: string[] = ["e.status = 'approved'", 'e.starts_at >= NOW()', 'e.starts_at <= DATE_ADD(NOW(), INTERVAL ? DAY)'];
  const params: unknown[] = [opts.days];
  if (opts.district_id) {
    where.push('e.district_id = ?');
    params.push(opts.district_id);
  }
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT e.id, COALESCE(e.title_en, e.title_bn) AS title, e.description, e.venue, e.starts_at,
            (SELECT COUNT(*) FROM event_interests ei WHERE ei.event_id = e.id) AS interest_count,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en
     FROM events e
     LEFT JOIN districts d ON d.id = e.district_id
     LEFT JOIN upazilas up ON up.id = e.upazila_id
     WHERE ${where.join(' AND ')}
     ORDER BY e.starts_at ASC
     LIMIT 100`,
    params
  );
  return rows as unknown as PublicEventRow[];
}

export const volunteerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+8801[3-9]\d{8}$/),
  district_id: z.coerce.number().int().positive().optional(),
  upazila_id: z.coerce.number().int().positive().optional(),
  message: z.string().trim().max(500).optional(),
  website: z.string().max(0).optional()
});

export async function createVolunteer(input: z.infer<typeof volunteerSchema>): Promise<void> {
  await pool.execute(
    `INSERT INTO volunteers (name, phone, district_id, upazila_id, message)
     VALUES (?, ?, ?, ?, ?)`,
    [input.name, input.phone, input.district_id ?? null, input.upazila_id ?? null, input.message ?? null]
  );
}
