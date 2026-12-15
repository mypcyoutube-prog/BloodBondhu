import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../src/config/db', () => {
  const execute = vi.fn();
  const query = vi.fn();
  const connection = {
    beginTransaction: vi.fn(),
    commit: vi.fn(),
    rollback: vi.fn(),
    release: vi.fn(),
    execute,
    query
  };
  return {
    pool: { execute, query, getConnection: vi.fn(async () => connection) },
    testConnection: vi.fn()
  };
});

vi.mock('../src/config/firebase', () => ({
  verifyFirebaseIdToken: vi.fn()
}));

vi.mock('../src/utils/password', () => ({
  hashPassword: vi.fn((v: string) => `hashed(${v})`),
  verifyPassword: vi.fn(
    (plain: string, hash: string | null) => hash === `hashed(${plain})`
  )
}));

vi.mock('../src/modules/notifications/notify', () => ({
  notifyTemplate: vi.fn(async () => undefined)
}));

vi.mock('../src/modules/auth/otp.service', () => ({
  requestDeletionOtp: vi.fn(async () => ({ sent: true, expires_in: 300 })),
  verifyDeletionOtp: vi.fn(async () => undefined)
}));

import { pool } from '../src/config/db';
import { buildApp } from '../src/app';
import { signAccessToken } from '../src/modules/auth/token.service';
import { finalizeExpiredDeletions } from '../src/modules/users/deletion.job';
import { runDonationReminderTick } from '../src/modules/jobs/reminders';
import { requestDeletionOtp, verifyDeletionOtp } from '../src/modules/auth/otp.service';
import { notifyTemplate } from '../src/modules/notifications/notify';

const executeRaw = pool.execute as unknown as {
  mockImplementation: (fn: unknown) => void;
  mockReset: () => void;
  mock: { calls: unknown[][] };
};
const queryRaw = pool.query as unknown as {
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
  mockReset: (): void => executeRaw.mockReset(),
  get mock(): { calls: unknown[][] } {
    return executeRaw.mock;
  }
};

function rows(result: unknown[]) {
  return [result, []] as unknown;
}

function header(result: Record<string, unknown>) {
  return [result, []] as unknown;
}

const PASSWORD_USER = {
  id: 600,
  phone: '+8801760000001',
  name: 'With Password',
  status: 'active',
  deleted_at: null,
  password_hash: 'hashed(secret1)',
  deletion_requested_at: null
};
const OTP_USER = {
  id: 601,
  phone: '+8801760000002',
  name: 'Otp Only',
  status: 'active',
  deleted_at: null,
  password_hash: null,
  deletion_requested_at: new Date()
};

function userFor(values: unknown[]): Record<string, unknown> | undefined {
  const id = Number(values?.[0]);
  if (id === PASSWORD_USER.id) return PASSWORD_USER;
  if (id === OTP_USER.id) return OTP_USER;
  return undefined;
}

const tokenFor = (id: number) => signAccessToken(id, []);

beforeEach(() => {
  executeMock.mockReset();
  queryRaw.mockReset();
  vi.mocked(requestDeletionOtp).mockClear();
  vi.mocked(verifyDeletionOtp).mockClear();
  vi.mocked(notifyTemplate).mockClear();
});

describe('account deletion confirmation', () => {
  it('accepts the password for accounts with a password hash', async () => {
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) return rows([userFor(values) ?? {}]);
      if (sql.startsWith('UPDATE users SET is_available')) return header({ affectedRows: 1 });
      return header({ affectedRows: 1 });
    });
    const res = await request(buildApp())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenFor(PASSWORD_USER.id)}`)
      .send({ password: 'secret1' });
    expect(res.status).toBe(200);
    expect(res.body.data.grace_days).toBe(30);
  });

  it('rejects a wrong password with 401', async () => {
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) return rows([userFor(values) ?? {}]);
      return header({ affectedRows: 1 });
    });
    const res = await request(buildApp())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenFor(PASSWORD_USER.id)}`)
      .send({ password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('invalid_credentials');
  });

  it('requires an OTP code for accounts without a password', async () => {
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) return rows([userFor(values) ?? {}]);
      return header({ affectedRows: 1 });
    });
    const res = await request(buildApp())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenFor(OTP_USER.id)}`)
      .send({});
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('otp_required');
  });

  it('accepts the OTP code for accounts without a password', async () => {
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) return rows([userFor(values) ?? {}]);
      return header({ affectedRows: 1 });
    });
    const res = await request(buildApp())
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenFor(OTP_USER.id)}`)
      .send({ otp: '123456' });
    expect(res.status).toBe(200);
    expect(verifyDeletionOtp).toHaveBeenCalledWith(OTP_USER.phone, '123456');
  });

  it('sends a deletion OTP for passwordless accounts', async () => {
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) return rows([userFor(values) ?? {}]);
      return header({ affectedRows: 1 });
    });
    const res = await request(buildApp())
      .post('/api/v1/users/me/deletion-otp')
      .set('Authorization', `Bearer ${tokenFor(OTP_USER.id)}`)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.data.sent).toBe(true);
    expect(requestDeletionOtp).toHaveBeenCalledWith(OTP_USER.phone);
  });

  it('refuses the deletion OTP for accounts that have a password', async () => {
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) return rows([userFor(values) ?? {}]);
      return header({ affectedRows: 1 });
    });
    const res = await request(buildApp())
      .post('/api/v1/users/me/deletion-otp')
      .set('Authorization', `Bearer ${tokenFor(PASSWORD_USER.id)}`)
      .send({});
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('password_exists');
  });
});

describe('cancelling a pending deletion', () => {
  it('clears deletion_requested_at and restores availability', async () => {
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) {
        return rows([{ ...OTP_USER, password_hash: 'hashed(x)' }]);
      }
      if (sql.includes('deletion_requested_at = NULL')) {
        return header({ affectedRows: 1 });
      }
      return header({ affectedRows: 1 });
    });
    const res = await request(buildApp())
      .post('/api/v1/users/me/delete-cancel')
      .set('Authorization', `Bearer ${tokenFor(OTP_USER.id)}`)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.data.cancelled).toBe(true);
  });

  it('returns 409 when no deletion is pending', async () => {
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ?')) return rows([userFor(values) ?? {}]);
      if (sql.includes('deletion_requested_at = NULL')) return header({ affectedRows: 0 });
      return header({ affectedRows: 1 });
    });
    const res = await request(buildApp())
      .post('/api/v1/users/me/delete-cancel')
      .set('Authorization', `Bearer ${tokenFor(OTP_USER.id)}`)
      .send({});
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('no_deletion_pending');
  });
});

describe('deletion finalizer', () => {
  it('anonymizes personal data of removed accounts', async () => {
    const sqls: string[] = [];
    executeMock.mockImplementation((sql) => {
      sqls.push(String(sql));
      return header({ affectedRows: 2 });
    });
    const removed = await finalizeExpiredDeletions();
    expect(removed).toBe(2);

    const anonymize = sqls.find((s) => s.includes("CONCAT('removed-'"));
    expect(anonymize).toBeDefined();
    expect(anonymize).toContain("name = 'Removed user'");
    expect(anonymize).toContain('email = NULL');
    expect(anonymize).toContain('photo_url = NULL');
    expect(anonymize).toContain('fcm_token = NULL');
    expect(anonymize).toContain('firebase_uid = NULL');
    expect(anonymize).toContain('address_line = NULL');
    expect(anonymize).toContain("phone NOT LIKE 'removed-%'");

    // OTP codes are cleared while the phone still matches the real number.
    const otpDelete = sqls.find((s) => s.includes('DELETE oc FROM otp_codes'));
    expect(otpDelete).toBeDefined();
    expect(sqls.indexOf(otpDelete!)).toBeLessThan(sqls.indexOf(anonymize!));
  });
});

describe('reminder lock', () => {
  it('runs the tick exactly once while holding GET_LOCK', async () => {
    queryRaw.mockImplementation((sql: unknown) => {
      const s = String(sql);
      if (s.includes('GET_LOCK')) return [[{ l: 1 }], []];
      if (s.includes('RELEASE_LOCK')) return [[{ l: 1 }], []];
      return [[], []];
    });
    queryRaw.mockImplementation((sql: unknown) => {
      const s = String(sql);
      if (s.includes('FROM users u')) return rows([{ id: 700 }]);
      if (s.includes('GET_LOCK')) return [[{ l: 1 }], []];
      if (s.includes('RELEASE_LOCK')) return [[{ l: 1 }], []];
      return [[], []];
    });
    const count = await runDonationReminderTick();
    expect(count).toBe(1);
    expect(notifyTemplate).toHaveBeenCalledTimes(1);
  });

  it('skips the tick when another instance holds the lock', async () => {
    queryRaw.mockImplementation((sql: unknown) => {
      const s = String(sql);
      if (s.includes('GET_LOCK')) return [[{ l: 0 }], []];
      return [[], []];
    });
    const count = await runDonationReminderTick();
    expect(count).toBeUndefined();
    expect(notifyTemplate).not.toHaveBeenCalled();
  });
});
