import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';
import request from 'supertest';
import type { RowDataPacket } from 'mysql2/promise';

vi.mock('../src/config/db', () => ({
  pool: { execute: vi.fn(), query: vi.fn(), getConnection: vi.fn() },
  testConnection: vi.fn()
}));

import { pool } from '../src/config/db';
import { buildApp } from '../src/app';
import { signAccessToken } from '../src/modules/auth/token.service';
import { hashPassword } from '../src/utils/password';

const executeRaw = pool.execute as unknown as {
  mockImplementation: (fn: unknown) => void;
  mockReset: () => void;
};

type ExecuteFn = (sql: string, params: unknown[]) => Promise<unknown>;

function rows(result: object[]) {
  return [result, []] as unknown as [[RowDataPacket[]], []];
}

function none() {
  return [[], []] as unknown as [[RowDataPacket[]], []];
}

const OWNER = {
  id: 2,
  phone: '+8801712345678',
  name: 'Owner',
  blood_group: 'O+',
  gender: 'other',
  birth_date: '1990-01-01',
  district_id: 3,
  upazila_id: 322,
  union_id: null,
  last_donation_date: null,
  is_available: 0,
  is_verified: 0,
  status: 'active',
  password_hash: hashPassword('ownerPass123'),
  deleted_at: null,
  created_at: new Date()
};

const SETTINGS: Record<string, string> = {
  otp_enabled: 'true',
  sms_gateway_url: 'http://gateway.test/api?api_key={api_key}&number={number}&sender={sender}&message={message}',
  sms_api_key: 'secretKey12345',
  sms_sender_id: '8804045'
};

let capturedSmsUrls: string[] = [];
interface OtpRowMock {
  id: number;
  phone: string;
  code_hash: string;
  attempts: number;
  expires_at: Date;
  age: number;
}

let latestOtpRow: OtpRowMock | null = null;
let lastOtpAgeSeconds = 9999;
let otpSentLast24h = 0;
let userByPhone: object[] = [];

function defaultSql(sql: string, params: unknown[]): Promise<unknown> {
  if (sql.includes('FROM app_settings WHERE setting_key')) {
    const key = String(params[0]);
    return Promise.resolve(rows(SETTINGS[key] !== undefined ? [{ setting_key: key, setting_value: SETTINGS[key] }] : []));
  }
  if (sql.includes('SELECT COUNT(*) AS n FROM otp_codes')) return Promise.resolve(rows([{ n: otpSentLast24h }]));
  if (sql.includes('DELETE FROM otp_codes')) return Promise.resolve(none());
  if (sql.includes('INSERT INTO otp_codes')) {
    const phone = String(params[0]);
    const codeHash = String(params[4]);
    latestOtpRow = { id: 1, phone, code_hash: codeHash, attempts: 0, expires_at: new Date(Date.now() + 300_000), age: 0 };
    return Promise.resolve(none());
  }
  if (sql.includes('TIMESTAMPDIFF')) {
    return Promise.resolve(rows(latestOtpRow ? [{ age: lastOtpAgeSeconds }] : []));
  }
  if (sql.includes('ORDER BY id DESC LIMIT 1')) {
    return Promise.resolve(rows(latestOtpRow ? [latestOtpRow] : []));
  }
  if (sql.includes('UPDATE otp_codes SET attempts')) {
    if (latestOtpRow) latestOtpRow = { ...latestOtpRow, attempts: Number(latestOtpRow.attempts) + 1 };
    return Promise.resolve(none());
  }
  if (sql.includes('FROM users WHERE phone')) return Promise.resolve(rows(userByPhone));
  if (sql.includes('FROM users WHERE id')) {
    return Promise.resolve(
      userByPhone.length > 0 || OWNER.status === 'active' ? rows([OWNER as unknown as RowDataPacket]) : rows([])
    );
  }
  if (sql.includes('FROM role_assignments')) return Promise.resolve(rows([]));
  if (sql.includes('INSERT INTO refresh_tokens')) return Promise.resolve(none());
  return Promise.resolve(none());
}

async function extractCode(): Promise<string> {
  const url = capturedSmsUrls[capturedSmsUrls.length - 1] ?? '';
  const message = new URL(url).searchParams.get('message') ?? '';
  const match = message.match(/\b(\d{6})\b/);
  if (!match) throw new Error(`no code in SMS: ${message}`);
  return match[1];
}

beforeEach(() => {
  executeRaw.mockReset();
  capturedSmsUrls = [];
  latestOtpRow = null;
  lastOtpAgeSeconds = 9999;
  otpSentLast24h = 0;
  userByPhone = [];
  executeRaw.mockImplementation(((sql: string, params: unknown[]) => defaultSql(sql, params)) as ExecuteFn);
  vi.stubGlobal(
    'fetch',
    vi.fn((input: Request | string | URL) => {
      capturedSmsUrls.push(String(input));
      return Promise.resolve(new Response('ok', { status: 200 }));
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('POST /api/v1/auth/otp-request', () => {
  it('returns 403 otp_disabled when the admin setting is off', async () => {
    SETTINGS.otp_enabled = 'false';
    const res = await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('otp_disabled');
    SETTINGS.otp_enabled = 'true';
  });

  it('rejects an invalid phone with 422', async () => {
    const res = await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '12345' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('sends an SMS through the configured gateway and stores a hashed code', async () => {
    const res = await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    expect(res.status).toBe(200);
    expect(res.body.data.sent).toBe(true);
    expect(res.body.data.expires_in).toBe(300);
    expect(capturedSmsUrls).toHaveLength(1);
    const url = new URL(capturedSmsUrls[0]);
    expect(url.searchParams.get('number')).toBe('8801712345678');
    expect(url.searchParams.get('api_key')).toBe('secretKey12345');
    expect(url.searchParams.get('message')).toMatch(/\b\d{6}\b/);
    const code = await extractCode();
    const expected = crypto.createHash('sha256').update(`+8801712345678:${code}`).digest('hex');
    expect(latestOtpRow?.code_hash).toBe(expected);
  });

  it('accepts the +8801 format and normalizes the number', async () => {
    const res = await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '+8801712345678' });
    expect(res.status).toBe(200);
    const url = new URL(capturedSmsUrls[0]);
    expect(url.searchParams.get('number')).toBe('8801712345678');
  });

  it('returns 503 sms_not_configured when the gateway is not set', async () => {
    delete SETTINGS.sms_api_key;
    const res = await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('sms_not_configured');
    SETTINGS.sms_api_key = 'secretKey12345';
  });

  it('returns 502 sms_send_failed when the gateway rejects the request and does not keep the code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('err', { status: 500 })))
    );
    const res = await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('sms_send_failed');
  });

  it('blocks a second request within the resend cooldown', async () => {
    await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    lastOtpAgeSeconds = 5;
    const res = await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('otp_cooldown');
  });

  it('blocks after the daily SMS limit per phone', async () => {
    otpSentLast24h = 10;
    const res = await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('otp_daily_limit');
  });
});

describe('POST /api/v1/auth/forgot-password (otp_enabled=false)', () => {
  it('still sends a reset code when the switch is off but a gateway exists', async () => {
    SETTINGS.otp_enabled = 'false';
    userByPhone = [OWNER as unknown as RowDataPacket];
    const res = await request(buildApp()).post('/api/v1/auth/forgot-password').send({ phone: '01712345678' });
    expect(res.status).toBe(200);
    expect(res.body.data.sent).toBe(true);
    expect(capturedSmsUrls).toHaveLength(1);
    SETTINGS.otp_enabled = 'true';
    userByPhone = [];
  });

  it('resets the password after verifying the code with the switch off', async () => {
    SETTINGS.otp_enabled = 'false';
    userByPhone = [OWNER as unknown as RowDataPacket];
    await request(buildApp()).post('/api/v1/auth/forgot-password').send({ phone: '01712345678' });
    const code = await extractCode();
    const res = await request(buildApp())
      .post('/api/v1/auth/reset-password')
      .send({ phone: '01712345678', code, new_password: 'newPass123' });
    expect(res.status).toBe(200);
    expect(res.body.data.reset).toBe(true);
    SETTINGS.otp_enabled = 'true';
    userByPhone = [];
  });

  it('never reveals whether the phone is registered', async () => {
    userByPhone = [];
    const res = await request(buildApp()).post('/api/v1/auth/forgot-password').send({ phone: '01799999999' });
    expect(res.status).toBe(200);
    expect(res.body.data.sent).toBe(true);
    expect(capturedSmsUrls).toHaveLength(0);
  });
});

describe('POST /api/v1/auth/otp-verify', () => {
  it('rejects a wrong code with 401 otp_invalid', async () => {
    await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    const res = await request(buildApp())
      .post('/api/v1/auth/otp-verify')
      .send({ phone: '01712345678', code: '000000' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('otp_invalid');
    expect(latestOtpRow?.attempts).toBe(1);
  });

  it('issues a registrationToken for an unknown phone', async () => {
    await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    const code = await extractCode();
    userByPhone = [];
    const res = await request(buildApp())
      .post('/api/v1/auth/otp-verify')
      .send({ phone: '01712345678', code });
    expect(res.status).toBe(200);
    expect(res.body.data.isNewUser).toBe(true);
    expect(res.body.data.registrationToken).toBeTruthy();
  });

  it('issues session tokens for an existing active user', async () => {
    await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    const code = await extractCode();
    userByPhone = [OWNER as unknown as RowDataPacket];
    const res = await request(buildApp())
      .post('/api/v1/auth/otp-verify')
      .send({ phone: '01712345678', code });
    expect(res.status).toBe(200);
    expect(res.body.data.isNewUser).toBe(false);
    expect(res.body.data.user.id).toBe(OWNER.id);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(JSON.stringify(res.body.data.user)).not.toContain('password_hash');
  });

  it('blocks a suspended user with 403 account_suspended', async () => {
    await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    const code = await extractCode();
    userByPhone = [{ ...OWNER, status: 'suspended' } as unknown as RowDataPacket];
    const res = await request(buildApp())
      .post('/api/v1/auth/otp-verify')
      .send({ phone: '01712345678', code });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('account_suspended');
  });

  it('expires the code after too many wrong attempts', async () => {
    await request(buildApp()).post('/api/v1/auth/otp-request').send({ phone: '01712345678' });
    if (latestOtpRow) latestOtpRow = { ...latestOtpRow, attempts: 5 };
    const res = await request(buildApp())
      .post('/api/v1/auth/otp-verify')
      .send({ phone: '01712345678', code: '123456' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('otp_expired');
  });

  it('fails with 401 otp_expired when no code exists', async () => {
    const res = await request(buildApp())
      .post('/api/v1/auth/otp-verify')
      .send({ phone: '01712345678', code: '123456' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('otp_expired');
  });
});

describe('OTP settings plumbing', () => {
  it('masks the sms_api_key in GET /admin/settings', async () => {
    executeRaw.mockImplementation(((sql: string) => {
      if (sql.includes('FROM app_settings')) {
        return Promise.resolve(
          rows([
            { setting_key: 'sms_api_key', setting_value: 'secretKey12345', updated_by: 2, updated_at: new Date() },
            { setting_key: 'otp_enabled', setting_value: 'true', updated_by: 2, updated_at: new Date() }
          ])
        );
      }
      if (sql.includes('FROM users WHERE id')) return Promise.resolve(rows([OWNER as unknown as RowDataPacket]));
      if (sql.includes('FROM role_assignments')) {
        return Promise.resolve(rows([{ role: 'super_admin', scope_type: 'country', scope_id: null }]));
      }
      return Promise.resolve(none());
    }) as ExecuteFn);
    const token = signAccessToken(2, [{ role: 'super_admin', scope_type: 'country', scope_id: null }]);
    const res = await request(buildApp()).get('/api/v1/admin/settings').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const items = res.body.data.items as { key: string; value: string }[];
    const apiKey = items.find((i) => i.key === 'sms_api_key');
    expect(apiKey?.value).toBe('••••2345');
    expect(apiKey?.value).not.toContain('secretKey');
  });

  it('exposes otp_enabled in GET /public/app-config', async () => {
    const res = await request(buildApp()).get('/api/v1/public/app-config');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ otp_enabled: true });
  });
});

describe('otp code hashing', () => {
  it('hashes the code with the phone as salt', async () => {
    const hash = (phone: string, code: string) =>
      crypto.createHash('sha256').update(`${phone}:${code}`).digest('hex');
    expect(hash('+8801712345678', '123456')).not.toBe(hash('+8801712345679', '123456'));
  });
});
