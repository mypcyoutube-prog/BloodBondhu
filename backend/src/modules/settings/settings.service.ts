import { z } from 'zod';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { env } from '../../config/env';
import { writeAudit } from '../audit/audit';

/*
 * Runtime settings overrides for the values that used to be env-only.
 * GET  /admin/settings  -> merged view (env default <- DB override) + meta
 * PUT  /admin/settings  -> upsert overrides (validated), audit-logged.
 *
 * NOTE: services still read env directly; wiring getValue() into every
 * consumer is deliberately left as a follow-up so no behaviour changes
 * silently when a value is edited.
 */

export const SETTING_KEYS = [
  'donation_gap_days',
  'female_gap_days',
  'max_requests_per_day',
  'report_threshold',
  'escalate_union_minutes',
  'escalate_upazila_minutes',
  'purge_after_days',
  'max_broadcasts_per_day',
  'broadcast_needs_approval',
  'max_assistants_per_district',
  'max_contact_reveals_per_day',
  'shortage_threshold',
  'otp_enabled',
  'notice_approval_required',
  'max_pinned_per_scope',
  'notice_default_expiry_days',
  'otp_length',
  'otp_expiry_minutes',
  'resend_cooldown_seconds',
  'max_verify_attempts',
  'daily_sms_limit_per_phone',
  'sms_gateway_url',
  'sms_api_key',
  'sms_sender_id',
  'smtp_host',
  'smtp_port',
  'smtp_user',
  'smtp_pass',
  'email_from'
] as const;

export type SettingKey = (typeof SETTING_KEYS)[number];

const ENV_DEFAULTS: Record<SettingKey, string> = {
  donation_gap_days: String(env.DONATION_GAP_DAYS),
  female_gap_days: env.FEMALE_GAP_DAYS ? String(env.FEMALE_GAP_DAYS) : '',
  max_requests_per_day: String(env.MAX_REQUESTS_PER_DAY),
  report_threshold: String(env.REPORT_THRESHOLD),
  escalate_union_minutes: String(env.ESCALATE_UNION_MINUTES),
  escalate_upazila_minutes: String(env.ESCALATE_UPAZILA_MINUTES),
  purge_after_days: String(env.PURGE_AFTER_DAYS),
  max_broadcasts_per_day: String(env.MAX_BROADCASTS_PER_DAY),
  broadcast_needs_approval: env.BROADCAST_NEEDS_APPROVAL,
  max_assistants_per_district: '3',
  max_contact_reveals_per_day: String(env.MAX_CONTACT_REVEALS_PER_DAY),
  shortage_threshold: String(env.SHORTAGE_THRESHOLD),
  otp_enabled: 'false',
  notice_approval_required: 'false',
  max_pinned_per_scope: '3',
  notice_default_expiry_days: '7',
  otp_length: '6',
  otp_expiry_minutes: '5',
  resend_cooldown_seconds: '60',
  max_verify_attempts: '5',
  daily_sms_limit_per_phone: '10',
  sms_gateway_url: '',
  sms_api_key: '',
  sms_sender_id: '',
  smtp_host: '',
  smtp_port: '587',
  smtp_user: '',
  smtp_pass: '',
  email_from: ''
};

const VALUE_SCHEMA: Record<SettingKey, z.ZodTypeAny> = {
  donation_gap_days: z.coerce.number().int().min(30).max(365),
  female_gap_days: z.union([z.literal(''), z.coerce.number().int().min(30).max(365)]),
  max_requests_per_day: z.coerce.number().int().min(1).max(20),
  report_threshold: z.coerce.number().int().min(1).max(20),
  escalate_union_minutes: z.coerce.number().int().min(5).max(720),
  escalate_upazila_minutes: z.coerce.number().int().min(15).max(1440),
  purge_after_days: z.coerce.number().int().min(7).max(365),
  max_broadcasts_per_day: z.coerce.number().int().min(1).max(20),
  broadcast_needs_approval: z.enum(['true', 'false']),
  max_assistants_per_district: z.coerce.number().int().min(1).max(10),
  max_contact_reveals_per_day: z.coerce.number().int().min(1).max(100),
  shortage_threshold: z.coerce.number().int().min(1).max(100),
  otp_enabled: z.enum(['true', 'false']),
  notice_approval_required: z.enum(['true', 'false']),
  max_pinned_per_scope: z.coerce.number().int().min(1).max(10),
  notice_default_expiry_days: z.coerce.number().int().min(1).max(365),
  otp_length: z.coerce.number().int().min(4).max(8),
  otp_expiry_minutes: z.coerce.number().int().min(1).max(30),
  resend_cooldown_seconds: z.coerce.number().int().min(30).max(3600),
  max_verify_attempts: z.coerce.number().int().min(3).max(10),
  daily_sms_limit_per_phone: z.coerce.number().int().min(1).max(50),
  sms_gateway_url: z.string().max(500),
  sms_api_key: z.string().max(255),
  sms_sender_id: z.string().max(64),
  smtp_host: z.string().max(255),
  smtp_port: z.coerce.number().int().min(1).max(65535),
  smtp_user: z.string().max(255),
  smtp_pass: z.string().max(255),
  email_from: z.string().max(255)
};

const SECRET_KEYS = new Set<SettingKey>(['sms_api_key', 'smtp_pass']);

type MetaRow = RowDataPacket & {
  setting_key: string;
  setting_value: string;
  updated_by: number | null;
  updated_at: Date;
};

export async function listSettings() {
  const [rows] = await pool.execute<MetaRow[]>(
    'SELECT setting_key, setting_value, updated_by, updated_at FROM app_settings'
  );
  const overrides = new Map(rows.map((r) => [r.setting_key, r]));
  return SETTING_KEYS.map((key) => {
    const override = overrides.get(key);
    const raw = override ? override.setting_value : ENV_DEFAULTS[key];
    return {
      key,
      value: SECRET_KEYS.has(key) ? maskSecret(raw) : raw,
      overridden: Boolean(override),
      updated_by: override ? override.updated_by : null,
      updated_at: override ? override.updated_at : null
    };
  });
}

function maskSecret(value: string): string {
  if (!value) return '';
  return `\u2022\u2022\u2022\u2022${value.slice(-4)}`;
}

function isMaskedSecret(value: string): boolean {
  return value.startsWith('\u2022\u2022\u2022\u2022');
}

export async function getSetting(key: SettingKey): Promise<string> {
  const [rows] = await pool.execute<MetaRow[]>(
    'SELECT setting_key, setting_value FROM app_settings WHERE setting_key = ?',
    [key]
  );
  const override = rows[0];
  return override ? override.setting_value : ENV_DEFAULTS[key];
}

export async function updateSettings(
  actorId: number,
  input: Record<string, string | number | boolean>
) {
  const entries = Object.entries(input);
  if (entries.length === 0) {
    throw new AppError(422, 'validation_error', 'No settings provided');
  }
  for (const [key, rawValue] of entries) {
    if (!(SETTING_KEYS as readonly string[]).includes(key)) {
      throw new AppError(422, 'validation_error', `Unknown setting: ${key}`);
    }
    if (SECRET_KEYS.has(key as SettingKey) && (rawValue === '' || isMaskedSecret(String(rawValue)))) {
      continue;
    }
    const value = rawValue === true ? 'true' : rawValue === false ? 'false' : String(rawValue);
    const parsed = VALUE_SCHEMA[key as SettingKey].safeParse(value);
    if (!parsed.success) {
      throw new AppError(422, 'validation_error', `Invalid value for ${key}`);
    }
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const [key, rawValue] of entries) {
      const value =
        rawValue === true ? 'true' : rawValue === false ? 'false' : String(rawValue);
      await connection.execute<ResultSetHeader>(
        `INSERT INTO app_settings (setting_key, setting_value, updated_by)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
        [key, value, actorId]
      );
    }
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  await writeAudit({
    actorId,
    action: 'settings.update',
    targetType: 'settings',
    details: { settings: input }
  });

  return listSettings();
}
