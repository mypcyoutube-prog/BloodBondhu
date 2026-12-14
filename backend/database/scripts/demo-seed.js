#!/usr/bin/env node
/* Optional demo data seeder: inserts sample donors and blood requests
   directly into the database (no app code changes). Safe to re-run:
   existing phones are skipped. For local testing / demos only. */
require('dotenv').config();
const mysql = require('mysql2/promise');

const DEMO_DONORS = [
  { phone: '+8801700010001', name: 'রফিকুল ইসলাম', blood_group: 'O+', gender: 'male', upazila: 'পাবা', union: 'বড়্গাছী', verified: 1 },
  { phone: '+8801700010002', name: 'সাদিয়া আফরিন', blood_group: 'O-', gender: 'female', upazila: 'পাবা', union: 'হরগ্রাম', verified: 1 },
  { phone: '+8801700010003', name: 'তানভীর হাসান', blood_group: 'B+', gender: 'male', upazila: 'পাবা', union: 'হরিয়ান', verified: 0 },
  { phone: '+8801700010004', name: 'মেহেদী হাসান', blood_group: 'A+', gender: 'male', upazila: 'বাঘা', union: null, verified: 1 },
  { phone: '+8801700010005', name: 'নুসরাত জাহান', blood_group: 'A-', gender: 'female', upazila: 'মোহনপুর', union: null, verified: 0 },
  { phone: '+8801700010006', name: 'জাহিদুল ইসলাম', blood_group: 'AB+', gender: 'male', upazila: 'দুর্গাপুর', union: null, verified: 0 },
  { phone: '+8801700010007', name: 'ফারজানা ইয়াসমিন', blood_group: 'AB-', gender: 'female', upazila: 'পুঠিয়া', union: null, verified: 1 },
  { phone: '+8801700010008', name: 'আশিকুর রহমান', blood_group: 'B-', gender: 'male', upazila: 'চারঘাট', union: null, verified: 0 },
  { phone: '+8801700010009', name: 'সুমাইয়া খাতুন', blood_group: 'O+', gender: 'female', upazila: 'পুঠিয়া', union: null, verified: 0 },
  { phone: '+8801700010010', name: 'ইমরান হোসেন', blood_group: 'O-', gender: 'male', upazila: 'পাবা', union: 'হরগ্রাম', verified: 1 }
];

const DEMO_REQUESTS = [
  { phone: '+8801700020001', name: 'ডেমো অনুরোধকারী', blood_group: 'O-', bags: 2, urgent: 1, hospital: 'রাজশাহী মেডিকেল কলেজ হাসপাতাল', hours: 10, note: 'অপারেশনের জন্য জরুরি প্রয়োজন।' },
  { phone: '+8801700020002', name: 'ডেমো অনুরোধকারী ২', blood_group: 'B+', bags: 1, urgent: 0, hospital: null, hours: 30, note: null },
  { phone: '+8801700020003', name: 'ডেমো অনুরোধকারী ৩', blood_group: 'A+', bags: 3, urgent: 1, hospital: 'উপজেলা স্বাস্থ্য কমপ্লেক্স', hours: 48, note: null }
];

const DISTRICT_ID = 15;

async function pickUpazila(conn, nameBn) {
  const [rows] = await conn.execute('SELECT id FROM upazilas WHERE district_id = ? AND name_bn = ? LIMIT 1', [DISTRICT_ID, nameBn]);
  if (rows[0]) return rows[0].id;
  const [fallback] = await conn.execute('SELECT id FROM upazilas WHERE district_id = ? ORDER BY id LIMIT 1', [DISTRICT_ID]);
  return fallback[0]?.id ?? null;
}

async function pickUnion(conn, upazilaId, nameBn) {
  if (!upazilaId) return null;
  const [rows] = await conn.execute('SELECT id FROM unions WHERE upazila_id = ? AND name_bn = ? LIMIT 1', [upazilaId, nameBn]);
  if (rows[0]) return rows[0].id;
  const [fallback] = await conn.execute('SELECT id FROM unions WHERE upazila_id = ? ORDER BY id LIMIT 1', [upazilaId]);
  return fallback[0]?.id ?? null;
}

async function ensureUser(conn, { phone, name, blood_group, gender, upazila, union, verified, requester }) {
  const [existing] = await conn.execute('SELECT id FROM users WHERE phone = ? LIMIT 1', [phone]);
  if (existing[0]) return existing[0].id;

  const upazilaId = await pickUpazila(conn, upazila);
  const unionId = await pickUnion(conn, upazilaId, union);
  const birth = requester ? '1990-01-01' : '1993-06-15';
  const lastDonation = requester ? null : '2026-06-01';
  const [result] = await conn.execute(
    `INSERT INTO users
       (phone, name, blood_group, gender, birth_date, district_id, upazila_id, union_id,
        last_donation_date, last_active_at, is_available, is_verified, status, language,
        consent_privacy, consent_donor_listing, consent_notifications, consent_age18, consent_contact)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), 1, ?, 'active', 'bn', 1, 1, 1, 1, 1)`,
    [phone, name, blood_group, gender, birth, DISTRICT_ID, upazilaId, unionId, lastDonation, verified]
  );
  return result.insertId;
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true
  });

  let donorsAdded = 0;
  for (const d of DEMO_DONORS) {
    const before = await conn.execute('SELECT id FROM users WHERE phone = ? LIMIT 1', [d.phone]);
    const id = await ensureUser(conn, d);
    if (!before[0][0]) donorsAdded += 1;
  }

  const [counts] = await conn.execute(
    `SELECT blood_group, COUNT(*) AS c FROM users
     WHERE status = 'active' AND is_available = 1 AND consent_donor_listing = 1
       AND district_id = ? GROUP BY blood_group`,
    [DISTRICT_ID]
  );
  console.log(`[1/2] Demo donors: ${donorsAdded} new (${DEMO_DONORS.length - donorsAdded} already existed)`);
  console.log('      Available donors in Rajshahi per group:',
    counts.map((r) => `${r.blood_group}=${r.c}`).join(', ') || 'none');

  let requestsAdded = 0;
  for (const r of DEMO_REQUESTS) {
    const [existing] = await conn.execute(
      'SELECT id FROM blood_requests WHERE requester_id = (SELECT id FROM users WHERE phone = ? LIMIT 1) LIMIT 1',
      [r.phone]
    );
    if (existing[0]) continue;
    const requesterId = await ensureUser(conn, { ...r, gender: 'male', requester: true, upazila: 'পাবা', union: 'বড়্গাছী', verified: 0 });
    const neededBy = new Date(Date.now() + r.hours * 3600 * 1000);
    await conn.execute(
      `INSERT INTO blood_requests
         (requester_id, blood_group, bags_needed, hospital_name, district_id, upazila_id, union_id,
          contact_phone, note, is_urgent, needed_by, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [requesterId, r.blood_group, r.bags, r.hospital, DISTRICT_ID, await pickUpazila(conn, 'পাবা'), await pickUnion(conn, await pickUpazila(conn, 'পাবা'), 'বড়্গাছী'), r.phone, r.note, r.urgent, neededBy]
    );
    requestsAdded += 1;
  }
  console.log(`[2/2] Demo requests: ${requestsAdded} new (each requester keeps one)`);

  await conn.end();
  console.log('\nDemo data ready. Log in on the site and check Find Donor / Blood requests.');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
