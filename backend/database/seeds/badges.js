/* Badges seed: donation milestones with Bangla + English titles.
   Safe to re-run (ON DUPLICATE KEY UPDATE on the unique donation_count). */
const mysql = require('mysql2/promise');

const BADGES = [
  {
    donation_count: 1,
    title_bn: 'প্রথম ফোঁটা',
    title_en: 'First Drop',
    description_bn: 'আপনার প্রথম রক্তদান — একটি জীবন বাঁচানোর যাত্রা শুরু হলো।',
    description_en: 'Your first blood donation — the journey of saving lives begins.'
  },
  {
    donation_count: 5,
    title_bn: 'জীবন রক্ষাকারী',
    title_en: 'Life Saver',
    description_bn: '৫ বার রক্ত দিয়ে আপনি প্রমাণ করেছেন, আপনি সত্যিকারের সাহসী মানুষ।',
    description_en: 'Five donations — you have proven yourself a true life saver.'
  },
  {
    donation_count: 10,
    title_bn: 'রক্তদান বীর',
    title_en: 'Blood Hero',
    description_bn: '১০ বার রক্তদান — আপনি একজন রক্তদান বীর।',
    description_en: 'Ten donations — you are a blood donation hero.'
  },
  {
    donation_count: 25,
    title_bn: 'মানবতার সেবক',
    title_en: 'Servant of Humanity',
    description_bn: '২৫ বার রক্তদান — মানবতার সেবায় আপনার অবদান অসামান্য।',
    description_en: 'Twenty-five donations — an outstanding contribution to humanity.'
  },
  {
    donation_count: 50,
    title_bn: 'জীবনদাতা',
    title_en: 'Lifegiver',
    description_bn: '৫০ বার রক্তদান — আপনি সত্যিকারের জীবনদাতা।',
    description_en: 'Fifty donations — a true lifegiver.'
  }
];

async function seedBadges(conn) {
  const values = BADGES.map((b) => [
    b.donation_count,
    b.title_bn,
    b.title_en,
    b.description_bn,
    b.description_en
  ]);
  await conn.query(
    `INSERT INTO badges (donation_count, title_bn, title_en, description_bn, description_en)
     VALUES ?
     ON DUPLICATE KEY UPDATE
       title_bn = VALUES(title_bn),
       title_en = VALUES(title_en),
       description_bn = VALUES(description_bn),
       description_en = VALUES(description_en)`,
    [values]
  );
  console.log(`badges seed: ${BADGES.length} badges`);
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
      await seedBadges(conn);
    } finally {
      await conn.end();
    }
  })().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}

module.exports = seedBadges;
