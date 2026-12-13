import { ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';

export interface AuditEntry {
  actorId?: number | null;
  actorType?: 'user' | 'system';
  action: string;
  targetType?: string | null;
  targetId?: number | null;
  details?: unknown;
  districtId?: number | null;
  upazilaId?: number | null;
  unionId?: number | null;
  ip?: string | null;
}

export async function writeAudit(entry: AuditEntry): Promise<void> {
  await pool.execute<ResultSetHeader>(
    `INSERT INTO audit_logs
       (actor_id, actor_type, action, target_type, target_id,
        scope_district_id, scope_upazila_id, scope_union_id, details, ip)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.actorId ?? null,
      entry.actorType ?? 'user',
      entry.action,
      entry.targetType ?? null,
      entry.targetId ?? null,
      entry.districtId ?? null,
      entry.upazilaId ?? null,
      entry.unionId ?? null,
      entry.details ? JSON.stringify(entry.details) : null,
      entry.ip ?? null
    ]
  );
}
