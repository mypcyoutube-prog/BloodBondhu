import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

vi.mock('../src/config/db', () => ({
  pool: { execute: vi.fn(), query: vi.fn(), getConnection: vi.fn() },
  testConnection: vi.fn()
}));

import crypto from 'crypto';
import { pool } from '../src/config/db';
import { buildApp } from '../src/app';
import { hashPassword } from '../src/utils/password';
import { signRegistrationToken } from '../src/modules/auth/token.service';

const executeRaw = pool.execute as unknown as {
  mockImplementation: (fn: unknown) => void;
  mockReset: () => void;
};

type ExecuteFn = (sql: string, params: unknown[]) => Promise<unknown>;

function rows(result: object[]) {
  return [result, []] as unknown as [[RowDataPacket[]], []];
}

function insertResult(insertId: number) {
  return [{ insertId, affectedRows: 1 }, []] as unknown as [ResultSetHeader[], []];
}

function none() {
  return [[], []] as unknown as [[RowDataPacket[]], []];
}

const SETTINGS: Record<string, string> = {
  otp_enabled: 'false'
};

const PASSWORD = 'testPass123';

function makeUser(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 9,
    phone: '+8801812345678',
    name: 'Test User',
    blood_group: 'B+',
    gender: 'male',
    birth_date: '1995-05-05',
    district_id: 3,
    upazila_id: 322,
    union_id: null,
    last_donation_date: null,
    is_available: 1,
    is_verified: 0,
    status: 'active',
    password_hash: hashPassword(PASSWORD),
    deleted_at: null,
    created_at: new Date(),
    ...overrides
  };
}

let userByPhone: object[] = [];
let insertedUser: Record<string, unknown> | null = null;
let roleRows: object[] = [];
let knownDeviceCount = 0;
let otpRow: { code_hash: string } | null = null;
let smsUrls: string[] = [];

function defaultSql(sql: string, params: unknown[]): Promise<unknown> {
  if (sql.includes('FROM refresh_tokens WHERE user_id')) {
    return Promise.resolve(rows([{ n: knownDeviceCount }]));
  }
  if (sql.includes('FROM role_assignments')) return Promise.resolve(rows(roleRows));
  if (sql.includes('INSERT INTO otp_codes')) {
    otpRow = { code_hash: String(params[4]) };
    return Promise.resolve(none());
  }
  if (sql.includes('TIMESTAMPDIFF')) return Promise.resolve(rows([{ age: 9999 }]));
  if (sql.includes('ORDER BY id DESC LIMIT 1')) {
    return Promise.resolve(rows(otpRow ? [otpRow as unknown as RowDataPacket] : []));
  }
  if (sql.includes('UPDATE otp_codes SET used_at')) return Promise.resolve(none());
  if (sql.includes('DELETE FROM otp_codes')) return Promise.resolve(none());
  if (sql.includes('SELECT COUNT(*) AS n FROM otp_codes')) return Promise.resolve(rows([{ n: 0 }]));
  if (sql.includes('FROM app_settings WHERE setting_key')) {
    const key = String(params[0]);
    return Promise.resolve(
      rows(SETTINGS[key] !== undefined ? [{ setting_key: key, setting_value: SETTINGS[key] }] : [])
    );
  }
  if (sql.includes('FROM users WHERE phone')) return Promise.resolve(rows(userByPhone));
  if (sql.includes('FROM users WHERE id')) {
    return Promise.resolve(rows(insertedUser ? [insertedUser as unknown as RowDataPacket] : []));
  }
  if (sql.includes('INSERT INTO users')) {
    insertedUser = makeUser({ phone: String(params[0]), name: String(params[1]) });
    return Promise.resolve(insertResult(9));
  }
  if (sql.includes('FROM upazilas')) return Promise.resolve(rows([{ id: 322 }]));
  if (sql.includes('FROM unions')) return Promise.resolve(rows([{ id: 99 }]));
  if (sql.includes('INSERT INTO refresh_tokens')) return Promise.resolve(none());
  return Promise.resolve(none());
}

beforeEach(() => {
  executeRaw.mockReset();
  userByPhone = [];
  insertedUser = null;
  roleRows = [];
  knownDeviceCount = 0;
  otpRow = null;
  smsUrls = [];
  SETTINGS.otp_enabled = 'false';
  delete SETTINGS.sms_gateway_url;
  delete SETTINGS.sms_api_key;
  executeRaw.mockImplementation(((sql: string, params: unknown[]) => defaultSql(sql, params)) as ExecuteFn);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const VALID_BODY = {
  phone: '01812345678',
  password: PASSWORD,
  name: 'Test User',
  blood_group: 'B+',
  gender: 'male',
  birth_date: '1995-05-05',
  district_id: 3,
  upazila_id: 322,
  is_available: true,
  consents: { privacy: true, donor_listing: true, notifications: true, age18: true }
};

describe('registration without OTP (otp_enabled=false)', () => {
  it('registers with phone + password and returns a session', async () => {
    const res = await request(buildApp()).post('/api/v1/auth/register').send(VALID_BODY);
    expect(res.status).toBe(201);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.name).toBe('Test User');
    expect(String(insertedUser?.password_hash)).toContain('scrypt$');
  });

  it('requires a password when registering without OTP', async () => {
    const { password: _pw, ...noPassword } = VALID_BODY;
    const res = await request(buildApp()).post('/api/v1/auth/register').send(noPassword);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('password_required');
  });

  it('blocks unverified registration while OTP is enabled', async () => {
    SETTINGS.otp_enabled = 'true';
    const res = await request(buildApp()).post('/api/v1/auth/register').send(VALID_BODY);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('otp_required');
  });

  it('still allows verified registration with a registrationToken while OTP is enabled', async () => {
    SETTINGS.otp_enabled = 'true';
    const token = signRegistrationToken('+8801812345678');
    const res = await request(buildApp())
      .post('/api/v1/auth/register')
      .send({ ...VALID_BODY, registrationToken: token, password: undefined });
    expect(res.status).toBe(201);
    expect(res.body.data.accessToken).toBeTruthy();
  });

  it('rejects a duplicate phone with 409', async () => {
    userByPhone = [makeUser()];
    const res = await request(buildApp()).post('/api/v1/auth/register').send(VALID_BODY);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('phone_already_registered');
  });

  it('rejects an invalid phone with 422', async () => {
    const res = await request(buildApp()).post('/api/v1/auth/register').send({ ...VALID_BODY, phone: '12345' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('accepts optional weight and address and rejects out-of-range weight', async () => {
    const ok = await request(buildApp())
      .post('/api/v1/auth/register')
      .send({ ...VALID_BODY, phone: '01812345699', weight_kg: 65, address_line: 'হলদে বাজার, পাবা' });
    expect(ok.status).toBe(201);

    insertedUser = null;
    const bad = await request(buildApp())
      .post('/api/v1/auth/register')
      .send({ ...VALID_BODY, phone: '01812345688', weight_kg: 10 });
    expect(bad.status).toBe(422);
    expect(bad.body.error.code).toBe('validation_error');
  });
});

describe('POST /api/v1/auth/login (phone + password)', () => {
  it('logs in an existing user with the correct password', async () => {
    userByPhone = [makeUser()];
    const res = await request(buildApp())
      .post('/api/v1/auth/login')
      .send({ phone: '01812345678', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.user.phone).toBe('+8801812345678');
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
  });

  it('accepts the +8801 phone format', async () => {
    userByPhone = [makeUser()];
    const res = await request(buildApp())
      .post('/api/v1/auth/login')
      .send({ phone: '+8801812345678', password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it('rejects a wrong password with 401 invalid_credentials', async () => {
    userByPhone = [makeUser()];
    const res = await request(buildApp())
      .post('/api/v1/auth/login')
      .send({ phone: '01812345678', password: 'wrongPass999' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('invalid_credentials');
  });

  it('rejects an unknown phone with 401 invalid_credentials', async () => {
    const res = await request(buildApp())
      .post('/api/v1/auth/login')
      .send({ phone: '01812345678', password: PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('invalid_credentials');
  });

  it('rejects a suspended account with 403 account_suspended', async () => {
    userByPhone = [makeUser({ status: 'suspended' })];
    const res = await request(buildApp())
      .post('/api/v1/auth/login')
      .send({ phone: '01812345678', password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('account_suspended');
  });
});

describe('2FA for moderator+ on a new device', () => {
  const modUser = () => makeUser({ email: 'mod@test.local' });
  const modRoles = [{ role: 'upazila_mod', scope_type: 'upazila', scope_id: 1, status: 'active' }];

  it('requires an OTP code on a new device even when otp_enabled=false', async () => {
    SETTINGS.sms_gateway_url =
      'http://gateway.test/api?api_key={api_key}&number={number}&sender={sender}&message={message}';
    SETTINGS.sms_api_key = 'secretKey12345';
    vi.stubGlobal(
      'fetch',
      vi.fn((input: Request | string | URL) => {
        smsUrls.push(String(input));
        return Promise.resolve(new Response('ok', { status: 200 }));
      })
    );
    userByPhone = [modUser()];
    insertedUser = modUser();
    roleRows = modRoles;

    const res = await request(buildApp())
      .post('/api/v1/auth/login')
      .send({ phone: '01812345678', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.otp_required).toBe(true);
    expect(res.body.data.login_token).toBeTruthy();
    expect(res.body.data.accessToken).toBeUndefined();

    const url = new URL(smsUrls[smsUrls.length - 1]);
    const code = (url.searchParams.get('message') ?? '').match(/\b(\d{6})\b/)![1];

    const verify = await request(buildApp())
      .post('/api/v1/auth/login/verify-2fa')
      .send({ login_token: res.body.data.login_token, code });
    expect(verify.status).toBe(200);
    expect(verify.body.data.accessToken).toBeTruthy();
    expect(JSON.stringify(verify.body.data.user)).not.toContain('password_hash');
  });

  it('signs in without OTP on a known device', async () => {
    userByPhone = [modUser()];
    roleRows = modRoles;
    knownDeviceCount = 1;
    const res = await request(buildApp())
      .post('/api/v1/auth/login')
      .set('user-agent', 'test-device')
      .send({ phone: '01812345678', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeTruthy();
  });

  it('answers 503 sms_not_configured when no SMS gateway and no email is set', async () => {
    userByPhone = [makeUser()];
    roleRows = modRoles;
    const res = await request(buildApp())
      .post('/api/v1/auth/login')
      .send({ phone: '01812345678', password: PASSWORD });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('sms_not_configured');
  });
});
