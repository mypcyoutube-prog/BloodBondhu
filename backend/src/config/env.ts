import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),

  DB_HOST: z.string().default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().min(1, 'DB_USER is required'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().min(1, 'DB_NAME is required'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 chars'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 chars'),
  ACCESS_TTL: z.string().default('15m'),
  REFRESH_TTL: z.string().default('30d'),

  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional(),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  // Set when behind Nginx/Cloudflare so req.ip and rate limits see the real
  // client IP. Empty = direct exposure (no proxy). Values: '1' for one trusted
  // hop (Nginx on the same host), a number of hops, a comma-separated
  // IP/subnet list, or 'loopback'. NEVER 'true' on a public network.
  TRUST_PROXY: z.string().default(''),

  DEV_AUTH_BYPASS: z.enum(['true', 'false']).default('false'),

  // Part 5: donor search, contact privacy, uploads
  DONATION_GAP_DAYS: z.coerce.number().int().positive().default(90),
  FEMALE_GAP_DAYS: z.coerce.number().int().positive().optional(),
  MAX_CONTACT_REVEALS_PER_DAY: z.coerce.number().int().positive().default(20),
  UPLOAD_DIR: z.string().default('./uploads'),
  PUBLIC_BASE_URL: z.string().default(''),

  // Part 6: requests, moderation, escalation
  MAX_REQUESTS_PER_DAY: z.coerce.number().int().positive().default(3),
  REPORT_THRESHOLD: z.coerce.number().int().positive().default(3),
  ESCALATE_UNION_MINUTES: z.coerce.number().int().positive().default(30),
  ESCALATE_UPAZILA_MINUTES: z.coerce.number().int().positive().default(60),
  PURGE_AFTER_DAYS: z.coerce.number().int().positive().default(30),
  COMPATIBLE_MATCH: z.enum(['true', 'false']).default('false'),
  DELETE_REJECT_RESTORE: z.enum(['active', 'hidden']).default('active'),

  // Part 7: notifications, broadcasts, reminders, stats
  MAX_MATCH_NOTIFY: z.coerce.number().int().positive().default(200),
  QUIET_ALERTS_PER_DAY: z.coerce.number().int().positive().default(5),
  MAX_BROADCASTS_PER_DAY: z.coerce.number().int().positive().default(3),
  BROADCAST_NEEDS_APPROVAL: z.enum(['true', 'false']).default('true'),
  SHORTAGE_THRESHOLD: z.coerce.number().int().positive().default(5),
  SHORTAGE_MAX_PER_RUN: z.coerce.number().int().positive().default(200),

  // Part 10: app config / maintenance gate
  APP_MIN_VERSION: z.string().regex(/^\d+(\.\d+)*$/, 'APP_MIN_VERSION must be semver-like, e.g. 1.2.0').default('1.0.0'),
  MAINTENANCE_MODE: z.enum(['true', 'false']).default('false'),
  MAINTENANCE_MESSAGE: z.string().default('')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production' && parsed.data.DEV_AUTH_BYPASS === 'true') {
  console.error('FATAL: DEV_AUTH_BYPASS=true is not allowed when NODE_ENV=production');
  process.exit(1);
}

export const env = parsed.data;
