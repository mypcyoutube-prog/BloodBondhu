import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { Assignment } from '../roles/roles.constants';
import { writeAudit } from '../audit/audit';

export interface HospitalRow extends RowDataPacket {
  id: number;
  name_bn: string;
  name_en: string;
  type: 'hospital' | 'blood_bank' | 'clinic';
  district_id: number;
  upazila_id: number;
  union_id: number | null;
  address: string | null;
  phone: string | null;
  map_link: string | null;
  is_active: number;
  is_hidden: number;
  deleted_at: string | null;
}

async function validateArea(data: { district_id: number; upazila_id: number; union_id?: number | null }): Promise<void> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT district_id FROM upazilas WHERE id = ? LIMIT 1',
    [data.upazila_id]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'Upazila not found');
  if (Number(rows[0].district_id) !== data.district_id) {
    throw new AppError(422, 'invalid_area', 'Upazila does not belong to the district');
  }
  if (data.union_id != null) {
    const [u] = await pool.execute<RowDataPacket[]>('SELECT upazila_id FROM unions WHERE id = ? LIMIT 1', [
      data.union_id
    ]);
    if (!u[0]) throw new AppError(404, 'not_found', 'Union not found');
    if (Number(u[0].upazila_id) !== data.upazila_id) {
      throw new AppError(422, 'invalid_area', 'Union does not belong to the upazila');
    }
  }
}

export async function list(
  filters: { district_id?: number; upazila_id?: number; type?: string; q?: string },
  page: number,
  limit: number
): Promise<{ items: HospitalRow[]; total: number }> {
  const where: string[] = ['h.is_active = 1', 'h.is_hidden = 0', 'h.deleted_at IS NULL'];
  const params: unknown[] = [];
  if (filters.district_id !== undefined) {
    where.push('h.district_id = ?');
    params.push(filters.district_id);
  }
  if (filters.upazila_id !== undefined) {
    where.push('h.upazila_id = ?');
    params.push(filters.upazila_id);
  }
  if (filters.type) {
    where.push('h.type = ?');
    params.push(filters.type);
  }
  if (filters.q) {
    where.push('(h.name_bn LIKE ? OR h.name_en LIKE ?)');
    params.push(`%${filters.q}%`, `%${filters.q}%`);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const offset = (page - 1) * limit;
  const [items] = await pool.query<RowDataPacket[]>(
    `SELECT h.id, h.name_bn, h.name_en, h.type, h.district_id, h.upazila_id, h.union_id,
            h.address, h.phone, h.map_link,
            d.name_bn AS district_bn, d.name_en AS district_en,
            up.name_bn AS upazila_bn, up.name_en AS upazila_en
       FROM hospitals h
       LEFT JOIN districts d ON d.id = h.district_id
       LEFT JOIN upazilas up ON up.id = h.upazila_id
       ${whereSql} ORDER BY h.name_en ASC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [totals] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS c FROM hospitals h ${whereSql}`, params);
  return { items: items as HospitalRow[], total: Number(totals[0].c) };
}

export async function create(
  actorId: number,
  assignments: Assignment[],
  data: Record<string, unknown>,
  ip?: string
): Promise<HospitalRow> {
  requireAreaAccess(assignments, Number(data.district_id), Number(data.upazila_id), data.union_id as number | null);
  await validateArea(data as never);
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO hospitals (name_bn, name_en, type, district_id, upazila_id, union_id, address, phone, map_link, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.name_bn,
      data.name_en,
      data.type,
      data.district_id,
      data.upazila_id,
      data.union_id ?? null,
      data.address ?? null,
      data.phone ?? null,
      data.map_link ?? null,
      actorId
    ] as any[]
  );
  const id = Number(result.insertId);
  await writeAudit({ actorId, action: 'hospital.created', targetType: 'hospital', targetId: id, details: data, ip });
  const [rows] = await pool.execute<HospitalRow[]>('SELECT * FROM hospitals WHERE id = ?', [id]);
  return rows[0];
}

export async function update(
  actorId: number,
  assignments: Assignment[],
  id: number,
  data: Record<string, unknown>,
  ip?: string
): Promise<HospitalRow> {
  const [rows] = await pool.execute<HospitalRow[]>(
    'SELECT * FROM hospitals WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [id]
  );
  if (!rows[0]) throw new AppError(404, 'not_found', 'Hospital not found');
  const existing = rows[0];
  requireAreaAccess(assignments, existing.district_id, existing.upazila_id, existing.union_id);

  const merged = { ...existing, ...data };
  if (data.district_id !== undefined || data.upazila_id !== undefined || data.union_id !== undefined) {
    await validateArea(merged as never);
  }

  await pool.execute<ResultSetHeader>(
    `UPDATE hospitals SET name_bn = ?, name_en = ?, type = ?, district_id = ?, upazila_id = ?, union_id = ?,
       address = ?, phone = ?, map_link = ? WHERE id = ?`,
    [
      merged.name_bn,
      merged.name_en,
      merged.type,
      merged.district_id,
      merged.upazila_id,
      merged.union_id ?? null,
      merged.address ?? null,
      merged.phone ?? null,
      merged.map_link ?? null,
      id
    ]
  );
  await writeAudit({ actorId, action: 'hospital.updated', targetType: 'hospital', targetId: id, details: data, ip });
  const [updated] = await pool.execute<HospitalRow[]>('SELECT * FROM hospitals WHERE id = ?', [id]);
  return updated[0];
}

export async function deactivate(actorId: number, id: number, ip?: string): Promise<void> {
  const [result] = await pool.execute<ResultSetHeader>(
    'UPDATE hospitals SET is_active = 0, deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL',
    [id]
  );
  if (result.affectedRows === 0) throw new AppError(404, 'not_found', 'Hospital not found');
  await writeAudit({ actorId, action: 'hospital.deactivated', targetType: 'hospital', targetId: id, ip });
}

function requireAreaAccess(
  assignments: Assignment[],
  districtId: number,
  upazilaId: number,
  unionId: number | null
): void {
  const okArea = assignments.some(
    (a) =>
      a.scope_type === 'country' ||
      (a.scope_type === 'district' && a.scope_id === districtId) ||
      (a.scope_type === 'upazila' && a.scope_id === upazilaId) ||
      (a.scope_type === 'union' && unionId != null && a.scope_id === unionId)
  );
  if (!okArea) throw new AppError(403, 'OUT_OF_SCOPE', 'This area is outside your scope');
}
