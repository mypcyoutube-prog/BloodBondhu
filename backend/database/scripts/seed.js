#!/usr/bin/env node
/* Runs all seeds in dependency order: locations -> badges -> superAdmin. */
require('dotenv').config();
const mysql = require('mysql2/promise');
const { runMigrations } = require('./migrate');
const seedLocations = require('../seeds/locations');
const seedBadges = require('../seeds/badges');
const seedSuperAdmin = require('../seeds/superAdmin');

async function main() {
  console.log('Ensuring migrations are up to date ...');
  await runMigrations(console.log);

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true
  });

  console.log('\n[1/3] Locations seed ...');
  await seedLocations(conn);
  console.log('[2/3] Badges seed ...');
  await seedBadges(conn);
  console.log('[3/3] Super admin seed ...');
  await seedSuperAdmin(conn);

  await conn.end();
  console.log('\nAll seeds complete.');
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
