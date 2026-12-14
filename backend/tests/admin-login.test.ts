import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import type { RowDataPacket } from 'mysql2/promise';

vi.mock('../src/config/db', () => ({
  pool: { execute: vi.fn(), query: vi.fn() },
  testConnection: vi.fn()
}));

import { pool } from '../src/config/db';
import { buildApp } from '../src/app';
import { hashPassword, verifyPassword } from '../src/utils/password';

const executeRaw = pool.execute as unknown as {
  mockImplementation: (fn: unknown) => void;
  mockReset: () => void;
  mock: { calls: unknown[][] };
};

type ExecuteFn = (sql: string) => Promise<unknown>;

const executeMock = {
  mockImplementation: (fn: ExecuteFn): void => {
    executeRaw.mockImplementation(async (sql: unknown) => fn(String(sql)));
  },
  mockReset: (): void => executeRaw.mockReset(),
  get mock(): { calls: unknown[][] } {
    return executeRaw.mock;
  }
};

function rows(result: RowDataPacket[]) {
  return [result, []] as unknown as [[RowDataPacket[]], []];
}

function none() {
  return [[] as unknown as RowDataPacket[], []] as unknown as [[RowDataPacket[]], []];
}

const OWNER = {
  id: 2,
  phone: '+8801700000000',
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

const BODY = { phone: '+8801700000000', password: 'ownerPass123' };

beforeEach(() => {
  executeMock.mockReset();
  executeMock.mockImplementation(async (sql: string) => {
    if (sql.includes('FROM users WHERE phone')) return rows([OWNER as unknown as RowDataPacket]);
    if (sql.includes('FROM role_assignments')) return rows([]);
    if (sql.includes('INSERT INTO refresh_tokens')) return none();
    return none();
  });
});

describe('POST /api/v1/auth/admin-login', () => {
  it('logs in with a correct phone + password and returns tokens', async () => {
    const res = await request(buildApp()).post('/api/v1/auth/admin-login').send(BODY);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.id).toBe(OWNER.id);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    expect(JSON.stringify(res.body.data.user)).not.toContain('password_hash');
  });

  it('rejects a wrong password with 401 invalid_credentials', async () => {
    const res = await request(buildApp())
      .post('/api/v1/auth/admin-login')
      .send({ ...BODY, password: 'wrongPass123' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('invalid_credentials');
  });

  it('rejects an unknown phone with 401', async () => {
    executeMock.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM users WHERE phone')) return rows([]);
      return none();
    });
    const res = await request(buildApp()).post('/api/v1/auth/admin-login').send(BODY);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('invalid_credentials');
  });

  it('blocks a suspended owner with 403 account_suspended', async () => {
    executeMock.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM users WHERE phone'))
        return rows([{ ...OWNER, status: 'suspended' } as unknown as RowDataPacket]);
      return none();
    });
    const res = await request(buildApp()).post('/api/v1/auth/admin-login').send(BODY);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('account_suspended');
  });

  it('rejects a short password with 422 validation_error', async () => {
    const res = await request(buildApp())
      .post('/api/v1/auth/admin-login')
      .send({ ...BODY, password: 'short' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('accepts local phone format 01XXXXXXXXX and normalizes it', async () => {
    const res = await request(buildApp())
      .post('/api/v1/auth/admin-login')
      .send({ ...BODY, phone: '01700000000' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.phone).toBe('+8801700000000');
  });

  it('rejects an invalid phone with 422', async () => {
    const res = await request(buildApp())
      .post('/api/v1/auth/admin-login')
      .send({ ...BODY, phone: '12345' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('validation_error');
  });
});

describe('password hashing', () => {
  it('hashes and verifies with a unique salt per call', () => {
    const a = hashPassword('same-plain-text');
    const b = hashPassword('same-plain-text');
    expect(a).not.toBe(b);
    expect(verifyPassword('same-plain-text', a)).toBe(true);
    expect(verifyPassword('wrong', a)).toBe(false);
  });

  it('returns false for malformed or missing stored hashes', () => {
    expect(verifyPassword('x', null)).toBe(false);
    expect(verifyPassword('x', '')).toBe(false);
    expect(verifyPassword('x', 'bcrypt$abc$def')).toBe(false);
  });
});
