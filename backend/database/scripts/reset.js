#!/usr/bin/env node
/* Drops the database and re-runs migrations + seeds.
   Blocked when NODE_ENV=production. */
require('dotenv').config();
const mysql = require('mysql2/promise');
const { runMigrations } = require('./migrate');
const seedLocations = require('../seeds/locations');
const seedBadges = require('../seeds/badges');
const seedSuperAdmin = require('../seeds/superAdmin');

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.error('REFUSING to run reset.js with NODE_ENV=production');
    process.exit(1);
  }

  const DB_HOST = process.env.DB_HOST || '127.0.0.1';
  const DB_PORT = Number(process.env.DB_PORT || 3306);
  const DB_USER = process.env.DB_USER;
  const DB_PASSWORD = process.env.DB_PASSWORD || '';
  const DB_NAME = process.env.DB_NAME;

  if (!DB_USER || !DB_NAME) {
    console.error('DB_USER and DB_NAME are required in .env');
    process.exit(1);
  }

  const conn = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true,
    allowPublicKeyRetrieval: true
  });

  console.log(`Dropping database ${DB_NAME} ...`);
  await conn.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);
  await conn.end();

  console.log('Re-running migrations ...');
  await runMigrations(console.log);

  const seeded = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true
  });
  await seedLocations(seeded);
  await seedBadges(seeded);
  await seedSuperAdmin(seeded);
  await seeded.end();

  console.log('\nReset complete: fresh schema + seeds.');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
