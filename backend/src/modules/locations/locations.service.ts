import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { cacheGet, cacheSet } from '../../utils/cache';

const LOCATION_TTL_MS = 24 * 60 * 60 * 1000;

interface DistrictRow extends RowDataPacket {
  id: number;
  name_bn: string;
  name_en: string;
  division: string;
}
interface UpazilaRow extends RowDataPacket {
  id: number;
  district_id: number;
  name_bn: string;
  name_en: string;
  is_district_sadar: number;
}
interface UnionRow extends RowDataPacket {
  id: number;
  upazila_id: number;
  name_bn: string;
  name_en: string;
  is_pourashava: number;
}


export async function listDistricts(): Promise<DistrictRow[]> {
  const key = 'locations:districts';
  const cached = cacheGet<DistrictRow[]>(key);
  if (cached) return cached;
  const [rows] = await pool.execute<DistrictRow[]>(
    'SELECT id, name_bn, name_en, division FROM districts ORDER BY name_en'
  );
  cacheSet(key, rows, LOCATION_TTL_MS);
  return rows;
}

export async function listUpazilas(districtId: number): Promise<UpazilaRow[]> {
  const key = `locations:upazilas:${districtId}`;
  const cached = cacheGet<UpazilaRow[]>(key);
  if (cached) return cached;
  const [rows] = await pool.execute<UpazilaRow[]>(
    'SELECT id, district_id, name_bn, name_en, is_district_sadar FROM upazilas WHERE district_id = ? ORDER BY is_district_sadar DESC, name_en',
    [districtId]
  );
  cacheSet(key, rows, LOCATION_TTL_MS);
  return rows;
}

export async function listUnions(upazilaId: number): Promise<UnionRow[]> {
  const key = `locations:unions:${upazilaId}`;
  const cached = cacheGet<UnionRow[]>(key);
  if (cached) return cached;
  const [rows] = await pool.execute<UnionRow[]>(
    'SELECT id, upazila_id, name_bn, name_en, is_pourashava FROM unions WHERE upazila_id = ? ORDER BY is_pourashava DESC, name_en',
    [upazilaId]
  );
  cacheSet(key, rows, LOCATION_TTL_MS);
  return rows;
}

export interface LocationHit {
  district_id: number;
  district_bn: string;
  district_en: string;
  upazila_id: number | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  union_id: number | null;
  union_bn: string | null;
  union_en: string | null;
}

export async function searchLocations(q: string, limit: number): Promise<LocationHit[]> {
  const key = `locations:search:${q}:${limit}`;
  const cached = cacheGet<LocationHit[]>(key);
  if (cached) return cached;
  const like = `%${q}%`;

  const [districtRows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, name_bn, name_en FROM districts WHERE name_bn LIKE ? OR name_en LIKE ? LIMIT ?',
    [like, like, limit]
  );
  const [upazilaRows] = await pool.execute<RowDataPacket[]>(
    `SELECT up.id, up.name_bn, up.name_en, d.id AS district_id, d.name_bn AS district_bn, d.name_en AS district_en
       FROM upazilas up JOIN districts d ON d.id = up.district_id
      WHERE up.name_bn LIKE ? OR up.name_en LIKE ? LIMIT ?`,
    [like, like, limit]
  );
  const [unionRows] = await pool.execute<RowDataPacket[]>(
    `SELECT un.id, un.name_bn, un.name_en, up.id AS upazila_id, up.name_bn AS upazila_bn, up.name_en AS upazila_en,
            d.id AS district_id, d.name_bn AS district_bn, d.name_en AS district_en
       FROM unions un
       JOIN upazilas up ON up.id = un.upazila_id
       JOIN districts d ON d.id = up.district_id
      WHERE un.name_bn LIKE ? OR un.name_en LIKE ? LIMIT ?`,
    [like, like, limit]
  );

  const hits: LocationHit[] = [
    ...(districtRows as unknown as Array<Record<string, unknown>>).map((r) => ({
      district_id: Number(r.id),
      district_bn: String(r.name_bn),
      district_en: String(r.name_en),
      upazila_id: null,
      upazila_bn: null,
      upazila_en: null,
      union_id: null,
      union_bn: null,
      union_en: null
    })),
    ...(upazilaRows as unknown as Array<Record<string, unknown>>).map((r) => ({
      district_id: Number(r.district_id),
      district_bn: String(r.district_bn),
      district_en: String(r.district_en),
      upazila_id: Number(r.id),
      upazila_bn: String(r.name_bn),
      upazila_en: String(r.name_en),
      union_id: null,
      union_bn: null,
      union_en: null
    })),
    ...(unionRows as unknown as Array<Record<string, unknown>>).map((r) => ({
      district_id: Number(r.district_id),
      district_bn: String(r.district_bn),
      district_en: String(r.district_en),
      upazila_id: Number(r.upazila_id),
      upazila_bn: String(r.upazila_bn),
      upazila_en: String(r.upazila_en),
      union_id: Number(r.id),
      union_bn: String(r.name_bn),
      union_en: String(r.name_en)
    }))
  ].slice(0, limit);

  cacheSet(key, hits, LOCATION_TTL_MS);
  return hits;
}

