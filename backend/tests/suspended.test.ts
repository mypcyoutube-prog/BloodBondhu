import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/db', () => ({
  pool: { execute: vi.fn(), query: vi.fn(), getConnection: vi.fn() },
  testConnection: vi.fn()
}));

vi.mock('../src/config/firebase', () => ({
  verifyFirebaseIdToken: vi.fn()
}));

import { pool } from '../src/config/db';
import { buildApp } from '../src/app';
import { signAccessToken } from '../src/modules/auth/token.service';

const executeRaw = pool.execute as unknown as {
  mockImplementation: (fn: unknown) => void;
  mockReset: () => void;
};

type ExecuteFn = (sql: string, values: unknown[]) => unknown;

const executeMock = {
  mockImplementation: (fn: ExecuteFn): void => {
    executeRaw.mockImplementation(async (sql: unknown, values: unknown) =>
      fn(String(sql), (values as unknown[]) ?? [])
    );
  },
  mockReset: (): void => executeRaw.mockReset()
};

/* loadActiveUser selects id, phone, name, status, deleted_at. */
const SUSPENDED = { id: 500, phone: '+8801790000001', name: 'Suspended User', status: 'suspended', deleted_at: null };
const ACTIVE = { id: 501, phone: '+8801790000002', name: 'Active User', status: 'active', deleted_at: null };
const REMOVED: { id: number; phone: string; name: string; status: string; deleted_at: Date | null } = { id: 502, phone: '+8801790000003', name: 'Removed User', status: 'removed', deleted_at: new Date() };

function userFor(values: unknown[]): Record<string, unknown> | undefined {
  const id = Number(values?.[0]);
  if (id === SUSPENDED.id) return SUSPENDED;
  if (id === ACTIVE.id) return ACTIVE;
  return undefined;
}

const tokenFor = (id: number) => signAccessToken(id, []);

describe('suspended accounts are blocked on write endpoints', () => {
  beforeEach(() => {
    executeMock.mockReset();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) {
        return [[userFor(values as unknown[]) ?? { id: -1, status: 'removed', deleted_at: new Date() }]];
      }
      return [[]];
    });
  });

  const blocked = (method: 'post' | 'patch' | 'delete', url: string, user: { id: number; status: string } = SUSPENDED) => async () => {
    const res = await request(buildApp())[method](url)
      .set('Authorization', `Bearer ${tokenFor(user.id)}`)
      .send({});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe(user === REMOVED ? 'account_removed' : 'account_suspended');
  };

  it('cannot create a blood request', blocked('post', '/api/v1/requests'));
  it('cannot respond to a request', blocked('post', '/api/v1/requests/1/respond'));
  it('cannot send a donor contact request', blocked('post', '/api/v1/donors/501/contact-request'));
  it('cannot mark event interest', blocked('post', '/api/v1/events/1/interest'));
  it('cannot update the profile', blocked('patch', '/api/v1/users/me'));
  it('cannot request account deletion', blocked('delete', '/api/v1/users/me'));
  it('cannot save an fcm token', blocked('post', '/api/v1/auth/fcm-token'));

  it('a removed account is blocked with account_removed', blocked('patch', '/api/v1/users/me', REMOVED));

  it('an active user with the same token passes the gate', async () => {
    const res = await request(buildApp())
      .patch('/api/v1/users/me/availability')
      .set('Authorization', `Bearer ${tokenFor(ACTIVE.id)}`)
      .send({ is_available: false });
    expect(res.status).not.toBe(401);
  });
});

describe('blocked accounts get a consistent 403 shape on auth endpoints', () => {
  beforeEach(() => {
    executeMock.mockReset();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) {
        return [[userFor(values as unknown[]) ?? { id: -1, status: 'removed', deleted_at: new Date() }]];
      }
      if (sql.includes('FROM refresh_tokens WHERE token_hash')) {
        return [[{ id: 9, user_id: SUSPENDED.id, expires_at: new Date(Date.now() + 86_400_000), revoked_at: null }]];
      }
      return [[]];
    });
  });

  it('GET /users/me answers 403 account_suspended', async () => {
    const res = await request(buildApp())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenFor(SUSPENDED.id)}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('account_suspended');
  });

  it('POST /auth/refresh answers 403 account_suspended (same shape as login)', async () => {
    const res = await request(buildApp())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'raw-refresh-token-0123456789abcdef' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('account_suspended');
  });
});
