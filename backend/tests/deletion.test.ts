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

vi.mock('../src/modules/users/photo.service', () => ({
  photoStorage: {
    save: vi.fn(async () => 'https://x/uploads/u.jpg'),
    deleteIfOwned: vi.fn(async () => undefined)
  },
  assertValidImage: vi.fn()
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
import { photoStorage } from '../src/modules/users/photo.service';
import { AppError } from '../src/utils/AppError';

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
  vi.mocked(photoStorage.deleteIfOwned).mockClear();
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
  it('anonymizes personal data of removed accounts across all user tables', async () => {
    const sqls: string[] = [];
    executeMock.mockImplementation((sql) => {
      const s = String(sql);
      sqls.push(s);
      if (s.includes('SELECT id, photo_url FROM users')) {
        return rows([{ id: 600, photo_url: 'https://x/uploads/u-1.jpg' }]);
      }
      return header({ affectedRows: 2 });
    });
    const removed = await finalizeExpiredDeletions();
    expect(removed).toBe(2);

    const anonymize = sqls.find((s) => s.includes("CONCAT('removed-', LPAD(id"));
    expect(anonymize).toBeDefined();
    expect(anonymize).toContain("name = 'Removed user'");
    expect(anonymize).toContain('email = NULL');
    expect(anonymize).toContain('photo_url = NULL');
    expect(anonymize).toContain('fcm_token = NULL');
    expect(anonymize).toContain('firebase_uid = NULL');
    expect(anonymize).toContain('address_line = NULL');
    expect(anonymize).toContain('is_diabetic = NULL');
    expect(anonymize).toContain('is_hypertensive = NULL');
    expect(anonymize).toContain("phone NOT LIKE 'removed-%'");

    // The stored profile photo file is deleted from disk.
    expect(photoStorage.deleteIfOwned).toHaveBeenCalledWith('https://x/uploads/u-1.jpg');

    // blood_requests: patient name, note and contact phone scrubbed.
    const requestScrub = sqls.find((s) => s.includes('UPDATE blood_requests'));
    expect(requestScrub).toBeDefined();
    expect(requestScrub).toContain('patient_name = NULL');
    expect(requestScrub).toContain('note = NULL');
    expect(requestScrub).toContain("contact_phone = CONCAT('removed-', LPAD(br.id, 8, '0'))");

    // Donor response messages wiped.
    expect(sqls.find((s) => s.includes('UPDATE request_responses'))).toBeDefined();

    // Reports and delete-requests by or targeting removed users are deleted.
    expect(sqls.find((s) => s.includes('DELETE r FROM reports'))).toBeDefined();
    expect(sqls.find((s) => s.includes('DELETE d FROM delete_requests'))).toBeDefined();

    // Notifications, event interests, contact reveals, sessions.
    expect(sqls.find((s) => s.includes('DELETE n FROM notifications'))).toBeDefined();
    expect(sqls.find((s) => s.includes('DELETE ei FROM event_interests'))).toBeDefined();
    expect(sqls.find((s) => s.includes('DELETE cr FROM contact_reveals'))).toBeDefined();
    expect(sqls.find((s) => s.includes('DELETE rt FROM refresh_tokens'))).toBeDefined();

    // Audit rows kept, but free-text details and IP scrubbed.
    const auditScrub = sqls.find((s) => s.includes('UPDATE audit_logs'));
    expect(auditScrub).toBeDefined();
    expect(auditScrub).toContain('details = NULL');
    expect(auditScrub).toContain('ip = NULL');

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


describe('public web deletion (OTP, no login)', () => {
  beforeEach(() => {
    executeMock.mockReset();
  });

  it('request answers generically for an unknown phone (no enumeration)', async () => {
    executeMock.mockImplementation((sql) => {
      if (String(sql).includes('FROM users WHERE phone')) return rows([]);
      return header({ affectedRows: 0 });
    });
    const res = await request(buildApp())
      .post('/api/v1/public/delete-account/request')
      .send({ phone: '+8801761111111' });
    expect(res.status).toBe(200);
    expect(res.body.data.sent).toBe(true);
    expect(requestDeletionOtp).not.toHaveBeenCalled();
  });

  it('request sends a deletion OTP for an existing account', async () => {
    executeMock.mockImplementation((sql) => {
      if (String(sql).includes('FROM users WHERE phone')) {
        return rows([{ id: OTP_USER.id, phone: OTP_USER.phone, status: 'active' }]);
      }
      return header({ affectedRows: 0 });
    });
    const res = await request(buildApp())
      .post('/api/v1/public/delete-account/request')
      .send({ phone: OTP_USER.phone });
    expect(res.status).toBe(200);
    expect(res.body.data.sent).toBe(true);
    expect(requestDeletionOtp).toHaveBeenCalledWith(OTP_USER.phone);
  });

  it('request falls back to support when no OTP channel exists', async () => {
    vi.mocked(requestDeletionOtp).mockRejectedValueOnce(
      new AppError(503, 'sms_not_configured', 'No SMS gateway or email service is configured')
    );
    executeMock.mockImplementation((sql) => {
      if (String(sql).includes('FROM users WHERE phone')) {
        return rows([{ id: OTP_USER.id, phone: OTP_USER.phone, status: 'active' }]);
      }
      return header({ affectedRows: 0 });
    });
    const res = await request(buildApp())
      .post('/api/v1/public/delete-account/request')
      .send({ phone: OTP_USER.phone });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('deletion_contact_support');
  });

  it('confirm marks the deletion pending after a verified code', async () => {
    const sqls: string[] = [];
    executeMock.mockImplementation((sql) => {
      const s = String(sql);
      sqls.push(s);
      if (s.includes('FROM users WHERE phone')) return rows([{ ...OTP_USER }]);
      return header({ affectedRows: 1 });
    });
    const res = await request(buildApp())
      .post('/api/v1/public/delete-account/confirm')
      .send({ phone: OTP_USER.phone, otp: '123456' });
    expect(res.status).toBe(200);
    expect(res.body.data.requested).toBe(true);
    expect(res.body.data.grace_days).toBe(30);
    expect(verifyDeletionOtp).toHaveBeenCalledWith(OTP_USER.phone, '123456');
    const update = sqls.find((s) => s.includes('deletion_requested_at = NOW()'));
    expect(update).toBeDefined();
    expect(update).toContain('consent_donor_listing = 0');
    expect(sqls.find((s) => s.includes('user.deletion_requested'))).toBeDefined();
  });

  it('confirm is idempotent when a deletion is already pending', async () => {
    executeMock.mockImplementation((sql) => {
      const s = String(sql);
      if (s.includes('FROM users WHERE phone')) return rows([{ ...OTP_USER }]);
      return header({ affectedRows: 0 });
    });
    const res = await request(buildApp())
      .post('/api/v1/public/delete-account/confirm')
      .send({ phone: OTP_USER.phone, otp: '123456' });
    expect(res.status).toBe(200);
    expect(res.body.data.requested).toBe(true);
  });

  it('confirm refuses removed accounts', async () => {
    executeMock.mockImplementation((sql) => {
      const s = String(sql);
      if (s.includes('FROM users WHERE phone')) {
        return rows([{ id: 602, phone: '+8801760000003', name: 'Gone', status: 'removed', deleted_at: new Date() }]);
      }
      return header({ affectedRows: 0 });
    });
    const res = await request(buildApp())
      .post('/api/v1/public/delete-account/confirm')
      .send({ phone: '+8801760000003', otp: '123456' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('invalid_state');
  });
});
