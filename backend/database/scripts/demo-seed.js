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

const DEMO_HOSPITALS = [
  { name_bn: 'রাজশাহী মেডিকেল কলেজ হাসপাতাল', name_en: 'Rajshahi Medical College Hospital', type: 'hospital', upazila: 'বোয়ালিয়া', address: 'Laxmipur, Rajshahi', phone: '0721772150' },
  { name_bn: 'শাহ মখদুম মেডিকেল কলেজ হাসপাতাল', name_en: 'Shah Makhdum Medical College Hospital', type: 'hospital', upazila: 'বোয়ালিয়া', address: 'Greater Road, Rajshahi', phone: '0721750044' },
  { name_bn: 'রাজশাহী সরকারি হাসপাতাল', name_en: 'Rajshahi General Hospital', type: 'hospital', upazila: 'বোয়ালিয়া', address: 'Uposhohor, Rajshahi', phone: null },
  { name_bn: 'রাজশাহী রক্তব্যাংক', name_en: 'Rajshahi Blood Bank', type: 'blood_bank', upazila: 'বোয়ালিয়া', address: 'Shaheb Bazar, Rajshahi', phone: '0721811000' },
  { name_bn: 'উপজেলা স্বাস্থ্য কমপ্লেক্স, পাবা', name_en: 'Paba Upazila Health Complex', type: 'hospital', upazila: 'পাবা', address: 'Paba, Rajshahi', phone: null },
  { name_bn: 'পুঠিয়া উপজেলা স্বাস্থ্য কমপ্লেক্স', name_en: 'Puthia Upazila Health Complex', type: 'hospital', upazila: 'পুঠিয়া', address: 'Puthia, Rajshahi', phone: null },
  { name_bn: 'বাঘা উপজেলা স্বাস্থ্য কমপ্লেক্স', name_en: 'Bagha Upazila Health Complex', type: 'hospital', upazila: 'বাঘা', address: 'Bagha, Rajshahi', phone: null },
  { name_bn: 'আল-মার্কাজ ক্লিনিক', name_en: 'Al-Markaz Clinic', type: 'clinic', upazila: 'বোয়ালিয়া', address: 'Kazla, Rajshahi', phone: null }
];

const DEMO_EVENTS = [
  { title_bn: 'স্বেচ্ছায় রক্তদান কর্মসূচি', title_en: 'Voluntary Blood Donation Camp', event_type: 'blood_camp', upazila: 'বোয়ালিয়া', venue: 'রাজশাহী কলেজ মাঠ', days_ahead: 3, duration_hours: 6 },
  { title_bn: 'রক্তদান সচেতনতা সপ্তাহ', title_en: 'Blood Donation Awareness Week', event_type: 'awareness', upazila: 'বোয়ালিয়া', venue: 'শহীদ এইচ. এম. কামরুজ্জামান মিলনায়তন', days_ahead: 8, duration_hours: 4 },
  { title_bn: 'থ্যালাসেমিয়া রোগীদের জন্য রক্ত শিবির', title_en: 'Blood Camp for Thalassemia Patients', event_type: 'blood_camp', upazila: 'পাবা', venue: 'পাবা উপজেলা পরিষদ', days_ahead: 14, duration_hours: 8 }
];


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

  const [admin] = await conn.execute(
    "SELECT id FROM users WHERE phone = ? ORDER BY id LIMIT 1", ['+8801700000000']
  );
  const [anyAdmin] = await conn.execute(
    'SELECT user_id AS id FROM role_assignments WHERE role = ? AND status = ? LIMIT 1', ['super_admin', 'active']
  );
  const creatorId = admin[0]?.id ?? anyAdmin[0]?.id ?? null;

  let hospitalsAdded = 0;
  for (const h of DEMO_HOSPITALS) {
    const [existing] = await conn.execute(
      'SELECT id FROM hospitals WHERE name_en = ? LIMIT 1', [h.name_en]
    );
    if (existing[0]) continue;
    const upazilaId = await pickUpazila(conn, h.upazila);
    if (!upazilaId) continue;
    await conn.execute(
      `INSERT INTO hospitals (name_bn, name_en, type, district_id, upazila_id, address, phone, created_by, is_active, is_hidden)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0)`,
      [h.name_bn, h.name_en, h.type, DISTRICT_ID, upazilaId, h.address, h.phone, creatorId]
    );
    hospitalsAdded += 1;
  }
  console.log(`[3/3] Demo hospitals: ${hospitalsAdded} new (${DEMO_HOSPITALS.length - hospitalsAdded} already existed)`);

  let eventsAdded = 0;
  for (const e of DEMO_EVENTS) {
    const [existing] = await conn.execute(
      'SELECT id FROM events WHERE title_en = ? LIMIT 1', [e.title_en]
    );
    if (existing[0]) continue;
    const upazilaId = await pickUpazila(conn, e.upazila);
    if (!upazilaId || !creatorId) continue;
    const startsAt = new Date(Date.now() + e.days_ahead * 24 * 3600 * 1000);
    const endsAt = new Date(startsAt.getTime() + e.duration_hours * 3600 * 1000);
    await conn.execute(
      `INSERT INTO events (title_bn, title_en, description, event_type, venue, district_id, upazila_id, starts_at, ends_at, status, created_by, approved_by)
       VALUES (?, ?, 'ডেমো ইভেন্ট: সবার অংশগ্রহণ প্রত্যাশিত।', ?, ?, ?, ?, ?, ?, 'approved', ?, ?)`,
      [e.title_bn, e.title_en, e.event_type, e.venue, DISTRICT_ID, upazilaId, startsAt, endsAt, creatorId, creatorId]
    );
    eventsAdded += 1;
  }
  console.log(`[4/4] Demo events: ${eventsAdded} new (${DEMO_EVENTS.length - eventsAdded} already existed)`);

  await conn.end();
  console.log('\nDemo data ready. Log in on the site and check Find Donor / Blood requests / Hospitals / Events.');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
