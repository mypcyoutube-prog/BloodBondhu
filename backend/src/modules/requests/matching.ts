import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { notify } from '../notifications/notify';

export interface RequestRow extends RowDataPacket {
  id: number;
  requester_id: number;
  patient_name: string | null;
  blood_group: string;
  bags_needed: number;
  hospital_id: number | null;
  hospital_name: string;
  district_id: number;
  upazila_id: number;
  union_id: number | null;
  contact_phone: string;
  note: string | null;
  is_urgent: number;
  needed_by: Date;
  status: 'active' | 'hidden' | 'delete_requested' | 'deleted' | 'fulfilled' | 'closed';
  escalated_level: 'union' | 'upazila' | 'district';
  deleted_at: Date | null;
}

/**
 * Part 6 stub: real FCM matching is built in Part 7. It will pick active,
 * available, eligible donors (same union -> upazila -> district) and send
 * push notifications without duplicates.
 */
export async function notifyMatchingDonors(request: RequestRow): Promise<void> {
  void request;
}

/** Notify in-scope moderators (union -> upazila -> district level) about a new request. */
export async function notifyAreaModerators(request: RequestRow, requestId: number): Promise<void> {
  const conditions: string[] = [];
  const params: any[] = [];
  if (request.union_id != null) {
    conditions.push("(ra.scope_type = 'union' AND ra.scope_id = ?)");
    params.push(request.union_id);
  }
  conditions.push("(ra.scope_type = 'upazila' AND ra.scope_id = ?)");
  params.push(request.upazila_id);
  conditions.push("(ra.scope_type = 'district' AND ra.scope_id = ?)");
  params.push(request.district_id);

  const [mods] = await pool.execute<RowDataPacket[]>(
    `SELECT DISTINCT ra.user_id FROM role_assignments ra
      WHERE ra.status = 'active' AND (${conditions.join(' OR ')})`,
    params
  );
  const userIds = mods.map((m) => Number(m.user_id));
  if (userIds.length === 0) return;

  await notify(userIds, {
    type: 'BLOOD_REQUEST_MATCH',
    title: 'নতুন রক্তের অনুরোধ',
    body: `আপনার এলাকায় ${request.blood_group} রক্তের ${request.bags_needed} ব্যাগ প্রয়োজন।`,
    refType: 'request',
    refId: requestId
  });
}
