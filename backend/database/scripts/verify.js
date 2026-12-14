#!/usr/bin/env node
/* Verification script:
   - prints row counts for every core table
   - districts must be exactly 64
   - warns if any upazila has zero unions
   - warns if any district has no sadar upazila */
require('dotenv').config();
const mysql = require('mysql2/promise');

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

  const count = async (table) => {
    const [[{ c }]] = await conn.query(`SELECT COUNT(*) AS c FROM \`${table}\``);
    return c;
  };

  const tables = [
    'districts',
    'upazilas',
    'unions',
    'users',
    'role_assignments',
    'blood_requests',
    'request_responses',
    'donations',
    'badges',
    'user_badges',
    'reports',
    'delete_requests',
    'audit_logs',
    'hospitals',
    'events',
    'notifications',
    'broadcasts',
    'refresh_tokens'
  ];

  console.log('=== Row counts ===');
  for (const t of tables) {
    try {
      console.log(`${t.padEnd(20)} ${await count(t)}`);
    } catch {
      console.log(`${t.padEnd(20)} (table missing)`);
    }
  }

  let failures = 0;

  const [[{ districtCount }]] = await conn.query('SELECT COUNT(*) AS districtCount FROM districts');
  console.log('\n=== Checks ===');
  if (districtCount === 64) {
    console.log('OK      districts = 64');
  } else {
    console.log(`FAIL    districts = ${districtCount}, expected 64`);
    failures += 1;
  }

  const [noSadar] = await conn.query(
    `SELECT d.id, d.name_bn, d.name_en
       FROM districts d
       LEFT JOIN upazilas u ON u.district_id = d.id AND u.is_district_sadar = 1
      WHERE u.id IS NULL`
  );
  if (noSadar.length === 0) {
    console.log('OK      every district has a sadar upazila');
  } else {
    console.log(`WARN    ${noSadar.length} district(s) without a sadar upazila:`);
    noSadar.forEach((d) => console.log(`        - ${d.id} ${d.name_en}`));
  }

  const [emptyUpazilas] = await conn.query(
    `SELECT u.id, u.district_id, u.name_bn, u.name_en
       FROM upazilas u
       LEFT JOIN unions un ON un.upazila_id = u.id
      WHERE un.id IS NULL`
  );
  if (emptyUpazilas.length === 0) {
    console.log('OK      every upazila has at least one union');
  } else {
    console.log(`WARN    ${emptyUpazilas.length} upazila(s) with zero unions (fill or verify data):`);
    emptyUpazilas.slice(0, 20).forEach((u) => console.log(`        - ${u.id} ${u.name_en} (district ${u.district_id})`));
    if (emptyUpazilas.length > 20) console.log(`        ... and ${emptyUpazilas.length - 20} more`);
  }

  const [[{ divisions }]] = await conn.query('SELECT COUNT(DISTINCT division) AS divisions FROM districts');
  if (divisions === 8) {
    console.log('OK      8 divisions represented');
  } else {
    console.log(`WARN    divisions = ${divisions}, expected 8`);
  }

  await conn.end();
  if (failures > 0) {
    console.error(`\n${failures} check(s) FAILED`);
    process.exit(1);
  }
  console.log('\nVerification finished.');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
