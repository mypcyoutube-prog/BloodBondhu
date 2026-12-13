import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { Assignment, ScopeLocation } from './roles.constants';

const CACHE_TTL_MS = 60_000;
const cache = new Map<number, { data: Assignment[]; expires: number }>();

export async function getActiveAssignments(userId: number): Promise<Assignment[]> {
  const hit = cache.get(userId);
  if (hit && hit.expires > Date.now()) {
    return hit.data;
  }
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT role, scope_type, scope_id FROM role_assignments WHERE user_id = ? AND status = 'active'",
    [userId]
  );
  const data = rows.map((r) => ({
    role: r.role as Assignment['role'],
    scope_type: r.scope_type as Assignment['scope_type'],
    scope_id: r.scope_id
  }));
  cache.set(userId, { data, expires: Date.now() + CACHE_TTL_MS });
  return data;
}

export function clearAssignmentCache(userId?: number): void {
  if (userId === undefined) {
    cache.clear();
  } else {
    cache.delete(userId);
  }
}

export function resolveScopeChain(item: Partial<ScopeLocation>): ScopeLocation {
  return {
    district_id: item.district_id ?? null,
    upazila_id: item.upazila_id ?? null,
    union_id: item.union_id ?? null
  };
}

export function canAccessLocation(assignment: Assignment, item: ScopeLocation): boolean {
  if (assignment.scope_type === 'country') return true;
  if (assignment.scope_type === 'district') {
    return item.district_id !== null && item.district_id === assignment.scope_id;
  }
  if (assignment.scope_type === 'upazila') {
    return item.upazila_id !== null && item.upazila_id === assignment.scope_id;
  }
  if (assignment.scope_type === 'union') {
    return item.union_id !== null && item.union_id === assignment.scope_id;
  }
  return false;
}

export function hasAnyAccess(assignments: Assignment[], item: ScopeLocation): boolean {
  return assignments.some((a) => canAccessLocation(a, item));
}

export function applyScopeFilter(
  assignments: Assignment[],
  alias = 'br'
): { fragment: string; params: unknown[] } {
  if (assignments.length === 0) {
    return { fragment: '1 = 0', params: [] };
  }
  const parts: string[] = [];
  const params: unknown[] = [];
  for (const a of assignments) {
    if (a.scope_type === 'country') {
      return { fragment: '1 = 1', params: [] };
    }
    if (a.scope_type === 'district') {
      parts.push(`\`${alias}\`.\`district_id\` = ?`);
      params.push(a.scope_id);
    } else if (a.scope_type === 'upazila') {
      parts.push(`\`${alias}\`.\`upazila_id\` = ?`);
      params.push(a.scope_id);
    } else if (a.scope_type === 'union') {
      parts.push(`\`${alias}\`.\`union_id\` = ?`);
      params.push(a.scope_id);
    }
  }
  return { fragment: `(${parts.join(' OR ')})`, params };
}
