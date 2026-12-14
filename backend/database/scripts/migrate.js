#!/usr/bin/env node
/* Migration runner: applies backend/database/migrations/*.sql in filename order.
   Only migrations not yet recorded in schema_migrations are executed. */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

async function runMigrations(log = console.log) {
  const {
    DB_HOST = '127.0.0.1',
    DB_PORT = '3306',
    DB_USER,
    DB_PASSWORD = '',
    DB_NAME
  } = process.env;

  if (!DB_USER || !DB_NAME) {
    throw new Error('DB_USER and DB_NAME are required in .env');
  }

  const conn = await mysql.createConnection({
    host: DB_HOST,
    port: Number(DB_PORT),
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true,
    allowPublicKeyRetrieval: true
  });

  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.query(`USE \`${DB_NAME}\``);
  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(255) NOT NULL PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const [appliedRows] = await conn.query('SELECT name FROM schema_migrations');
  const applied = new Set(appliedRows.map((r) => r.name));

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    log('No migration files found.');
    await conn.end();
    return;
  }

  let failures = 0;
  for (const file of files) {
    if (applied.has(file)) {
      log(`skip    ${file} (already applied)`);
      continue;
    }
    log(`running ${file} ...`);
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    try {
      // Note: DDL auto-commits in MySQL; a failed migration may leave partial
      // tables from the same file. Use reset.js in development to recover.
      await conn.query(sql);
      await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
      log(`done    ${file}`);
    } catch (err) {
      failures += 1;
      log(`FAILED  ${file}: ${err.message}`);
      break;
    }
  }

  await conn.end();
  if (failures > 0) {
    throw new Error(`${failures} migration(s) failed`);
  }
  log('All migrations complete.');
}

if (require.main === module) {
  runMigrations().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}

module.exports = { runMigrations };
