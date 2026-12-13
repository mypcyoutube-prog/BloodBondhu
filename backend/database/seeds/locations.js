/* Locations seed: reads CSV files from seeds/data/ and bulk-inserts with
   INSERT ... ON DUPLICATE KEY UPDATE so it is safe to re-run.
   CSV columns (header row required, UTF-8, quoted fields supported):
     districts.csv  id,name_bn,name_en,division
     upazilas.csv   id,district_id,name_bn,name_en,is_district_sadar
     unions.csv     id,upazila_id,name_bn,name_en,is_pourashava */
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const BATCH_SIZE = 500;

const DIVISIONS = [
  'Barishal',
  'Chattogram',
  'Dhaka',
  'Khulna',
  'Mymensingh',
  'Rajshahi',
  'Rangpur',
  'Sylhet'
];

function parseCsv(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field.replace(/\r$/, ''));
      field = '';
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }

  const [header, ...data] = rows.filter((r) => r.length > 1 || (r[0] && r[0].trim() !== ''));
  const cols = header.map((h) => h.trim());
  return data.map((r) => Object.fromEntries(cols.map((c, i) => [c, (r[i] || '').trim()])));
}

async function batchUpsert(conn, table, columns, rows, updateColumns) {
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    const placeholders = chunk.map(() => `(${columns.map(() => '?').join(', ')})`).join(', ');
    const updates = updateColumns.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(', ');
    const values = chunk.flatMap((r) => columns.map((c) => r[c]));
    await conn.query(
      `INSERT INTO \`${table}\` (${columns.map((c) => `\`${c}\``).join(', ')})
       VALUES ${placeholders}
       ON DUPLICATE KEY UPDATE ${updates}`,
      values
    );
  }
}

async function seedLocations(conn) {
  const districts = parseCsv(path.join(DATA_DIR, 'districts.csv'));
  for (const d of districts) {
    if (!DIVISIONS.includes(d.division)) {
      throw new Error(`districts.csv row ${d.id}: unknown division "${d.division}" (use one of: ${DIVISIONS.join(', ')})`);
    }
  }
  await batchUpsert(
    conn,
    'districts',
    ['id', 'name_bn', 'name_en', 'division'],
    districts.map((d) => ({ ...d, id: Number(d.id) })),
    ['name_bn', 'name_en', 'division']
  );

  const upazilas = parseCsv(path.join(DATA_DIR, 'upazilas.csv'));
  for (const u of upazilas) {
    if (!['0', '1'].includes(u.is_district_sadar)) {
      throw new Error(`upazilas.csv row ${u.id}: is_district_sadar must be 0 or 1`);
    }
  }
  await batchUpsert(
    conn,
    'upazilas',
    ['id', 'district_id', 'name_bn', 'name_en', 'is_district_sadar'],
    upazilas.map((u) => ({
      id: Number(u.id),
      district_id: Number(u.district_id),
      name_bn: u.name_bn,
      name_en: u.name_en,
      is_district_sadar: Number(u.is_district_sadar)
    })),
    ['district_id', 'name_bn', 'name_en', 'is_district_sadar']
  );

  const unions = parseCsv(path.join(DATA_DIR, 'unions.csv'));
  for (const un of unions) {
    if (!['0', '1'].includes(un.is_pourashava)) {
      throw new Error(`unions.csv row ${un.id}: is_pourashava must be 0 or 1`);
    }
  }
  await batchUpsert(
    conn,
    'unions',
    ['id', 'upazila_id', 'name_bn', 'name_en', 'is_pourashava'],
    unions.map((un) => ({
      id: Number(un.id),
      upazila_id: Number(un.upazila_id),
      name_bn: un.name_bn,
      name_en: un.name_en,
      is_pourashava: Number(un.is_pourashava)
    })),
    ['upazila_id', 'name_bn', 'name_en', 'is_pourashava']
  );

  console.log(
    `locations seed: ${districts.length} districts, ${upazilas.length} upazilas, ${unions.length} unions`
  );
}

if (require.main === module) {
  require('dotenv').config();
  const mysql = require('mysql2/promise');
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
      await seedLocations(conn);
    } finally {
      await conn.end();
    }
  })().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}

module.exports = seedLocations;
