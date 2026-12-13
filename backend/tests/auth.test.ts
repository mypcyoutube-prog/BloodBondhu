import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import type { RowDataPacket } from 'mysql2/promise';

vi.mock('../src/config/db', () => ({
  pool: { execute: vi.fn(), query: vi.fn() },
  testConnection: vi.fn()
}));

vi.mock('../src/config/firebase', () => ({
  verifyFirebaseIdToken: vi.fn()
}));

import { pool } from '../src/config/db';
import { verifyFirebaseIdToken } from '../src/config/firebase';
import { buildApp } from '../src/app';
import { signRegistrationToken } from '../src/modules/auth/token.service';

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

const verifyMock = vi.mocked(verifyFirebaseIdToken);

function rows(result: RowDataPacket[]) {
  return [result, []] as unknown as [[RowDataPacket[]], []];
}

function none() {
  return [[] as unknown as RowDataPacket[], []] as unknown as [[RowDataPacket[]], []];
}

const USER = {
  id: 7,
  phone: '+8801712345678',
  name: 'Rahim Uddin',
  blood_group: 'O+',
  gender: 'male',
  birth_date: '1995-05-10',
  district_id: 3,
  upazila_id: 322,
  union_id: 1010,
  last_donation_date: null,
  is_available: 1,
  is_verified: 0,
  status: 'active',
  deleted_at: null,
  created_at: new Date()
};

const REGISTER_BODY = {
  registrationToken: '',
  name: 'Karim Mia',
  blood_group: 'B+',
  gender: 'male',
  birth_date: '1998-03-20',
  district_id: 3,
  upazila_id: 322,
  union_id: 1010,
  is_available: true,
  consents: { privacy: true, donor_listing: true, notifications: true, age18: true }
};

beforeEach(() => {
  executeMock.mockReset();
  verifyMock.mockReset();
});
describe('POST /api/v1/auth/register', () => {
  it('rejects a user younger than 18 with 422', async () => {
    const token = signRegistrationToken('+8801912345678');
    const app = buildApp();

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...REGISTER_BODY, registrationToken: token, birth_date: '2012-01-01' });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('validation_error');
    expect(JSON.stringify(res.body.error.details)).toContain('18');
    expect(executeRaw).not.toHaveBeenCalled();
  });

  it('rejects an upazila that does not belong to the district', async () => {
    const token = signRegistrationToken('+8801912345678');
    const app = buildApp();

    executeMock.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM users WHERE phone')) return rows([]);
      if (sql.includes('FROM upazilas WHERE id')) return rows([]);
      return none();
    });

    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...REGISTER_BODY, registrationToken: token });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('invalid_location');
    expect(res.body.error.message).toMatch(/upazila does not belong/i);
  });
});

describe('POST /api/v1/auth/refresh', () => {
  it('rotates the refresh token and returns a new pair', async () => {
    const app = buildApp();

    executeMock.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM refresh_tokens WHERE token_hash')) {
        return rows([
          {
            id: 1,
            user_id: 7,
            expires_at: new Date(Date.now() + 86400_000),
            revoked_at: null
          } as unknown as RowDataPacket
        ]);
      }
      if (sql.includes('SELECT * FROM users WHERE id')) {
        return rows([USER as unknown as RowDataPacket]);
      }
      if (sql.includes('FROM role_assignments')) return rows([]);
      return none();
    });

    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'a'.repeat(64) });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.id).toBe(7);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();

    const calls = executeMock.mock.calls.map((c) => String(c[0]));
    expect(calls.some((s) => s.includes('SET revoked_at = NOW() WHERE id'))).toBe(true);
    expect(calls.some((s) => s.includes('INSERT INTO refresh_tokens'))).toBe(true);
  });

  it('revokes ALL sessions when a revoked token is reused', async () => {
    const app = buildApp();

    executeMock.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM refresh_tokens WHERE token_hash')) {
        return rows([
          {
            id: 2,
            user_id: 7,
            expires_at: new Date(Date.now() + 86400_000),
            revoked_at: new Date(Date.now() - 3600_000)
          } as unknown as RowDataPacket
        ]);
      }
      return none();
    });

    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'b'.repeat(64) });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('refresh_token_reuse');

    const calls = executeMock.mock.calls.map((c) => String(c[0]));
    expect(calls.some((s) => s.includes('SET revoked_at = NOW() WHERE user_id'))).toBe(true);
  });
});

describe('POST /api/v1/auth/verify-token', () => {
  it('blocks a suspended user with 403 account_suspended', async () => {
    const app = buildApp();
    verifyMock.mockResolvedValue('+8801712345678');

    executeMock.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM users WHERE phone')) {
        return rows([{ ...USER, status: 'suspended' } as unknown as RowDataPacket]);
      }
      return none();
    });

    const res = await request(app)
      .post('/api/v1/auth/verify-token')
      .send({ idToken: 'firebase-id-token-abc123' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('account_suspended');
  });

  it('returns isNewUser=true with a registrationToken for unknown phones', async () => {
    const app = buildApp();
    verifyMock.mockResolvedValue('+8801932145678');

    executeMock.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM users WHERE phone')) return rows([]);
      return none();
    });

    const res = await request(app)
      .post('/api/v1/auth/verify-token')
      .send({ idToken: 'firebase-id-token-abc123' });

    expect(res.status).toBe(200);
    expect(res.body.data.isNewUser).toBe(true);
    expect(res.body.data.registrationToken).toBeTruthy();
  });
});
