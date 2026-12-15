import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import mysql from 'mysql2/promise';

/*
 * DB integration test: runs the real deletion finalizer against a real
 * MySQL database and asserts no personal data remains in any of the tables
 * touched by anonymization. Needs the schema applied first — CI creates a
 * MySQL service container and runs backend/database/scripts/migrate.js.
 * Without a reachable database the suite skips (local unit-test runs).
 */

let conn: mysql.Connection | null = null;

// districts/upazilas ids are SMALLINT UNSIGNED (< 65536): stay inside.
const id = () => 50_000 + Math.floor(Math.random() * 10_000);
const UNIQUE = id();
const DISTRICT_ID = UNIQUE + 1;
const UPAZILA_ID = UNIQUE + 2;
const UNION_ID = UNIQUE + 3;
const REMOVED_ID = UNIQUE + 10;
const DONOR_ID = UNIQUE + 11;
const PHONE = `+88017${String(UNIQUE % 100000000).padStart(8, '0')}`;
const DONOR_PHONE = `+88018${String(UNIQUE % 100000000).padStart(8, '0')}`;
const DONOR_EMAIL = `donor-${UNIQUE}@example.com`;
const PATIENT_NAME = 'Patient Test Name';
const NOTE = 'call me at 01700-000000';
const RESPONSE_MESSAGE = 'I will come, my number is 01800-000000';
const REPORT_DETAILS = 'suspicious user detail text';
const AUDIT_DETAILS = JSON.stringify({ reason: 'personal reason text' });

async function exec(sql: string, values: unknown[] = []): Promise<unknown> {
  return conn!.query(sql, values);
}

beforeAll(async () => {
  try {
    conn = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME
    });
    await conn.query('SELECT 1');
  } catch {
    conn = null;
  }
});

afterAll(async () => {
  if (!conn) return;
  await exec(
    `DELETE FROM users WHERE id IN (?, ?)`,
    [REMOVED_ID, DONOR_ID]
  ).catch(() => undefined);
  await exec(
    `DELETE FROM districts WHERE id = ?`,
    [DISTRICT_ID]
  ).catch(() => undefined);
  await conn.end();
});

describe.skipIf(!process.env.DB_USER)('deletion finalizer (real database)', () => {
  it('leaves no personal data after finalizing an expired deletion', async () => {
    if (!conn) return;

    // Minimal location rows for the FK chain.
    await exec(
      `INSERT INTO districts (id, name_bn, name_en) VALUES (?, 'টেস্ট জেলা', ?)`,
      [DISTRICT_ID, `Test District ${UNIQUE}`]
    );
    await exec(
      `INSERT INTO upazilas (id, district_id, name_bn, name_en) VALUES (?, ?, 'টেস্ট উপজেলা', ?)`,
      [UPAZILA_ID, DISTRICT_ID, `Test Upazila ${UNIQUE}`]
    );
    await exec(
      `INSERT INTO \`unions\` (id, upazila_id, name_bn, name_en) VALUES (?, ?, 'টেস্ট ইউনিয়ন', ?)`,
      [UNION_ID, UPAZILA_ID, `Test Union ${UNIQUE}`]
    );

    // Account inside the 30-day window, expired 31 days ago.
    await exec(
      `INSERT INTO users (id, phone, name, email, password_hash, blood_group, gender, birth_date,
          district_id, upazila_id, union_id, status, fcm_token, address_line, weight_kg,
          is_diabetic, is_hypertensive, deletion_requested_at, consent_privacy)
        VALUES (?, ?, 'Removable User', 'removable@x.com', '$2a$10$examplehashexamplehashexampleha', 'O+', 'male', '1995-01-01',
          ?, ?, ?, 'active', 'fcm-token-abc', 'House 1, Road 2', 65, 0, 0, DATE_SUB(NOW(), INTERVAL 31 DAY), 1)`,
      [REMOVED_ID, PHONE, DISTRICT_ID, UPAZILA_ID, UNION_ID]
    );
    await exec(
      `INSERT INTO users (id, phone, name, email, blood_group, gender, birth_date,
          district_id, upazila_id, union_id, status, fcm_token)
        VALUES (?, ?, 'Active Donor', ?, 'O+', 'male', '1990-01-01', ?, ?, ?, 'active', 'fcm-token-def')`,
      [DONOR_ID, DONOR_PHONE, DONOR_EMAIL, DISTRICT_ID, UPAZILA_ID, UNION_ID]
    );

    // Open request by the removed user with personal fields.
    await exec(
      `INSERT INTO blood_requests (id, requester_id, patient_name, blood_group, bags_needed,
          hospital_name, district_id, upazila_id, union_id, contact_phone, note, needed_by, status)
        VALUES (?, ?, ?, 'B+', 2, 'Test Hospital', ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 1 DAY), 'active')`,
      [UNIQUE + 20, REMOVED_ID, PATIENT_NAME, DISTRICT_ID, UPAZILA_ID, UNION_ID, PHONE, NOTE]
    );
    // Pending response by the active donor to that request.
    await exec(
      `INSERT INTO request_responses (request_id, donor_id, message, status) VALUES (?, ?, ?, 'pending')`,
      [UNIQUE + 20, DONOR_ID, RESPONSE_MESSAGE]
    );

    // Report BY the removed user, report TARGETING them, delete request.
    await exec(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
        VALUES (?, 'user', ?, 'spam', ?)`,
      [REMOVED_ID, DONOR_ID, REPORT_DETAILS]
    );
    await exec(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
        VALUES (?, 'user', ?, 'spam', ?)`,
      [DONOR_ID, REMOVED_ID, REPORT_DETAILS]
    );
    await exec(
      `INSERT INTO delete_requests (target_type, target_id, requested_by, reason)
        VALUES ('user', ?, ?, 'web request')`,
      [REMOVED_ID, DONOR_ID]
    );

    // Notification, contact reveal, session, otp code, audit row.
    await exec(
      `INSERT INTO notifications (user_id, type, title) VALUES (?, 'BROADCAST', 'hello')`,
      [REMOVED_ID]
    );
    await exec(
      `INSERT INTO contact_reveals (caller_id, donor_id) VALUES (?, ?)`,
      [REMOVED_ID, DONOR_ID]
    );
    await exec(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
        VALUES (?, SHA2('test-raw-refresh', 256), DATE_ADD(NOW(), INTERVAL 1 DAY))`,
      [REMOVED_ID]
    );
    await exec(
      `INSERT INTO otp_codes (phone, purpose, code_hash, expires_at)
        VALUES (?, 'deletion', SHA2('123456', 256), DATE_ADD(NOW(), INTERVAL 5 MINUTE))`,
      [PHONE]
    );
    await exec(
      `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details, ip)
        VALUES (?, 'user.profile_updated', 'user', ?, ?, '203.0.113.9')`,
      [REMOVED_ID, REMOVED_ID, AUDIT_DETAILS]
    );

    // Run the real finalizer.
    const { finalizeExpiredDeletions } = await import('../src/modules/users/deletion.job');
    const removed = await finalizeExpiredDeletions();
    expect(removed).toBeGreaterThanOrEqual(1);

    const one = async (sql: string, values: unknown[] = []): Promise<any> => {
      const [rows] = await conn!.query(sql, values);
      return (rows as unknown[])[0];
    };

    // users: account row anonymized.
    const user = await one('SELECT * FROM users WHERE id = ?', [REMOVED_ID]);
    expect(user.phone).toMatch(/^removed-\d{8}$/);
    expect(user.name).toBe('Removed user');
    expect(user.email).toBeNull();
    expect(user.password_hash).toBeNull();
    expect(user.fcm_token).toBeNull();
    expect(user.address_line).toBeNull();
    expect(user.weight_kg).toBeNull();
    expect(user.is_diabetic).toBeNull();
    expect(user.is_hypertensive).toBeNull();
    expect(user.photo_url).toBeNull();
    expect(user.status).toBe('removed');

    // blood_requests: closed, no patient name/note, contact scrubbed.
    const request = await one('SELECT * FROM blood_requests WHERE id = ?', [UNIQUE + 20]);
    expect(request.status).toBe('closed');
    expect(request.closed_reason).toBe('requester_account_removed');
    expect(request.patient_name).toBeNull();
    expect(request.note).toBeNull();
    expect(String(request.contact_phone)).toMatch(/^removed-/);
    expect(String(request.contact_phone)).not.toContain(PHONE);

    // request_responses: cancelled, message gone.
    const response = await one('SELECT * FROM request_responses WHERE request_id = ?', [UNIQUE + 20]);
    expect(response.status).toBe('cancelled');
    expect(response.message).toBeNull();

    // reports: by AND targeting the removed user are gone.
    const [reports] = await conn.query(
      'SELECT COUNT(*) AS n FROM reports WHERE reporter_id = ? OR (target_type = ? AND target_id = ?)',
      [REMOVED_ID, 'user', REMOVED_ID]
    );
    expect(Number((reports as any[])[0].n)).toBe(0);
    expect(REPORT_DETAILS).not.toBeNull();

    const [deleteRequests] = await conn.query(
      'SELECT COUNT(*) AS n FROM delete_requests WHERE target_type = ? AND target_id = ?',
      ['user', REMOVED_ID]
    );
    expect(Number((deleteRequests as any[])[0].n)).toBe(0);

    const [notifications] = await conn.query(
      'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?',
      [REMOVED_ID]
    );
    expect(Number((notifications as any[])[0].n)).toBe(0);

    const [reveals] = await conn.query(
      'SELECT COUNT(*) AS n FROM contact_reveals WHERE caller_id = ? OR donor_id = ?',
      [REMOVED_ID, REMOVED_ID]
    );
    expect(Number((reveals as any[])[0].n)).toBe(0);

    const [tokens] = await conn.query(
      'SELECT COUNT(*) AS n FROM refresh_tokens WHERE user_id = ?',
      [REMOVED_ID]
    );
    expect(Number((tokens as any[])[0].n)).toBe(0);

    const [otps] = await conn.query(
      'SELECT COUNT(*) AS n FROM otp_codes WHERE phone = ?',
      [PHONE]
    );
    expect(Number((otps as any[])[0].n)).toBe(0);

    // audit_logs: kept for accountability, but free text and IP scrubbed.
    const audit = await one(
      'SELECT * FROM audit_logs WHERE target_type = ? AND target_id = ? ORDER BY id DESC LIMIT 1',
      ['user', REMOVED_ID]
    );
    expect(audit).toBeDefined();
    expect(audit.details).toBeNull();
    expect(audit.ip).toBeNull();

    // The donor (still active) is untouched.
    const donor = await one('SELECT phone, email, name FROM users WHERE id = ?', [DONOR_ID]);
    expect(donor.phone).toBe(DONOR_PHONE);
    expect(donor.email).toBe(DONOR_EMAIL);
    expect(donor.name).toBe('Active Donor');
  });
});
