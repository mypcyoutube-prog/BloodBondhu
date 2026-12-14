/* Super admin seed: creates the first super_admin from env vars.
   Required: SUPER_ADMIN_PHONE (+8801XXXXXXXXX). Optional: SUPER_ADMIN_NAME,
   SUPER_ADMIN_PASSWORD (min 8 chars) for phone+password admin login.
   Never hard-code a real phone number here. Safe to re-run. */
const mysql = require('mysql2/promise');
const { randomBytes, scryptSync } = require('crypto');

const PHONE_RE = /^\+8801[3-9]\d{8}$/;

function hashPassword(plain) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

async function seedSuperAdmin(conn) {
  const phone = process.env.SUPER_ADMIN_PHONE;
  const name = process.env.SUPER_ADMIN_NAME || 'Super Admin';

  if (!phone || !PHONE_RE.test(phone)) {
    throw new Error(
      'SUPER_ADMIN_PHONE is missing or invalid. Set it in .env as +8801XXXXXXXXX (E.164).'
    );
  }

  const [[district]] = await conn.query('SELECT id FROM districts ORDER BY id LIMIT 1');
  const [[upazila]] = await conn.query(
    'SELECT id FROM upazilas WHERE district_id = ? ORDER BY is_district_sadar DESC, id LIMIT 1',
    [district.id]
  );

  await conn.query(
    `INSERT INTO users
       (phone, name, blood_group, gender, birth_date, district_id, upazila_id,
        is_available, status, consent_privacy, consent_donor_listing, consent_notifications, consent_age18)
     VALUES (?, ?, 'O+', 'other', '1990-01-01', ?, ?, 0, 'active', 1, 0, 1, 1)
     ON DUPLICATE KEY UPDATE name = VALUES(name), status = 'active'`,
    [phone, name, district.id, upazila.id]
  );

  const [[user]] = await conn.query('SELECT id FROM users WHERE phone = ? LIMIT 1', [phone]);

  const [[existing]] = await conn.query(
    `SELECT id FROM role_assignments
      WHERE user_id = ? AND role = 'super_admin' AND scope_type = 'country' LIMIT 1`,
    [user.id]
  );

  if (!existing) {
    await conn.query(
      `INSERT INTO role_assignments
         (user_id, role, scope_type, scope_id, status, proposed_by, approved_by, reviewed_at)
       VALUES (?, 'super_admin', 'country', NULL, 'active', ?, ?, NOW())`,
      [user.id, user.id, user.id]
    );
    console.log(`superAdmin seed: user #${user.id} (${phone}) is now super_admin`);
  } else {
    await conn.query(
      `UPDATE role_assignments SET status = 'active', approved_by = ?, reviewed_at = NOW()
        WHERE id = ?`,
      [user.id, existing.id]
    );
    console.log(`superAdmin seed: user #${user.id} already has the super_admin role (kept active)`);
  }

  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (password) {
    if (password.length < 8) {
      throw new Error('SUPER_ADMIN_PASSWORD must be at least 8 characters.');
    }
    await conn.query('UPDATE users SET password_hash = ? WHERE id = ? AND status = \'active\'', [
      hashPassword(password),
      user.id
    ]);
    console.log(`superAdmin seed: password login enabled for user #${user.id}`);
  }
}

if (require.main === module) {
  require('dotenv').config();
  (async () => {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME,
      charset: 'utf8mb4'
    });
    try {
      await seedSuperAdmin(conn);
    } finally {
      await conn.end();
    }
  })().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}

module.exports = seedSuperAdmin;
