import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';

interface BannerRow extends RowDataPacket {
  id: number;
  title_bn: string;
  title_en: string;
  subtitle_bn: string | null;
  subtitle_en: string | null;
  cta_label_bn: string | null;
  cta_label_en: string | null;
  image_url: string | null;
  link_url: string | null;
  sort_order: number;
  is_active: number;
}

export interface FeaturedDonorRow extends RowDataPacket {
  id: number;
  name: string;
  photo_url: string | null;
  blood_group: string;
  is_verified: number;
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
  district_name_bn: string | null;
  district_name_en: string | null;
  upazila_name_bn: string | null;
  upazila_name_en: string | null;
  union_name_bn: string | null;
  union_name_en: string | null;
  sort_order: number;
}

const BANNER_COLUMNS =
  'id, title_bn, title_en, subtitle_bn, subtitle_en, cta_label_bn, cta_label_en, image_url, link_url, sort_order, is_active';

function toRow(r: BannerRow) {
  return { ...r, is_active: r.is_active === 1 };
}

export async function listBanners(includeInactive: boolean) {
  const where = includeInactive ? '' : 'WHERE is_active = 1';
  const [rows] = await pool.execute<BannerRow[]>(
    `SELECT ${BANNER_COLUMNS} FROM banners ${where} ORDER BY sort_order ASC, id ASC`
  );
  return rows.map(toRow);
}

export async function createBanner(patch: Record<string, unknown>) {
  const columns = Object.keys(patch);
  const sets = columns.map((c) => `\`${c}\` = ?`).join(', ');
  const values: any[] = columns.map((c) => (typeof patch[c] === 'boolean' ? (patch[c] ? 1 : 0) : patch[c]));
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO banners (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    values
  );
  return getBanner(result.insertId);
}

export async function getBanner(id: number) {
  const [rows] = await pool.execute<BannerRow[]>(
    `SELECT ${BANNER_COLUMNS} FROM banners WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!rows[0]) throw new AppError(404, 'banner_not_found', 'Banner not found');
  return toRow(rows[0]);
}

export async function updateBanner(id: number, patch: Record<string, unknown>) {
  await getBanner(id);
  const columns = Object.keys(patch);
  const sets = columns.map((c) => `\`${c}\` = ?`).join(', ');
  const values: any[] = columns.map((c) => (typeof patch[c] === 'boolean' ? (patch[c] ? 1 : 0) : patch[c]));
  await pool.execute(`UPDATE banners SET ${sets} WHERE id = ?`, [...values, id] as any[]);
  return getBanner(id);
}

export async function deleteBanner(id: number) {
  await getBanner(id);
  await pool.execute('DELETE FROM banners WHERE id = ?', [id]);
}

export async function listFeaturedDonors(limit = 10) {
  const [rows] = await pool.execute<FeaturedDonorRow[]>(
    `SELECT u.id, u.name, u.photo_url, u.blood_group, u.is_verified,
            u.district_id, u.upazila_id, u.union_id,
            d.name_bn AS district_name_bn, d.name_en AS district_name_en,
            up.name_bn AS upazila_name_bn, up.name_en AS upazila_name_en,
            un.name_bn AS union_name_bn, un.name_en AS union_name_en,
            fd.sort_order
       FROM featured_donors fd
       JOIN users u ON u.id = fd.user_id
       LEFT JOIN districts d ON d.id = u.district_id
       LEFT JOIN upazilas up ON up.id = u.upazila_id
       LEFT JOIN unions un ON un.id = u.union_id
      WHERE u.status = 'active' AND u.deleted_at IS NULL
      ORDER BY fd.sort_order ASC, fd.pinned_at DESC
      LIMIT ?`,
    [limit]
  );
  return rows;
}

export async function pinFeaturedDonor(userId: number, pinnedBy: number, sortOrder: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, is_verified, deleted_at FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  const user = rows[0];
  if (!user || user.deleted_at) throw new AppError(404, 'user_not_found', 'User not found');
  if (user.is_verified !== 1) {
    throw new AppError(422, 'donor_not_verified', 'Only verified donors can be featured');
  }
  await pool.execute<ResultSetHeader>(
    `INSERT INTO featured_donors (user_id, pinned_by, sort_order)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE pinned_by = VALUES(pinned_by), sort_order = VALUES(sort_order)`,
    [userId, pinnedBy, sortOrder]
  );
}

export async function unpinFeaturedDonor(userId: number) {
  const [result] = await pool.execute<ResultSetHeader>(
    'DELETE FROM featured_donors WHERE user_id = ?',
    [userId]
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, 'not_featured', 'Donor is not featured');
  }
}
