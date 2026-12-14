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
    execute
  };
  return {
    pool: { execute, query, getConnection: vi.fn(async () => connection) },
    testConnection: vi.fn()
  };
});

vi.mock('../src/config/firebase', () => ({
  verifyFirebaseIdToken: vi.fn(),
  sendMulticastChunks: vi.fn(async () => ({ successCount: 0, failureCount: 0, invalidTokens: [] })),
  getMessaging: vi.fn(() => null)
}));

import { pool } from '../src/config/db';
import { sendMulticastChunks } from '../src/config/firebase';
import { buildApp } from '../src/app';
import { signAccessToken, RoleSnapshot } from '../src/modules/auth/token.service';
import { clearAssignmentCache } from '../src/modules/roles/scope.service';
import { notifyMatchingDonors } from '../src/modules/requests/matching';
import type { RequestRow } from '../src/modules/requests/matching';

const executeRaw = pool.execute as unknown as {
  mockImplementation: (fn: unknown) => void;
  mockReset: () => void;
  mockClear: () => void;
  mock: { calls: unknown[][] };
};
const queryRaw = pool.query as unknown as {
  mockImplementation: (fn: unknown) => void;
  mockReset: () => void;
  mockClear: () => void;
  mock: { calls: unknown[][] };
};

type ExecuteFn = (sql: string, values: unknown[]) => unknown;

const executeMock = {
  mockImplementation: (fn: ExecuteFn): void => {
    executeRaw.mockImplementation(async (sql: unknown, values: unknown) =>
      fn(String(sql), (values as unknown[]) ?? [])
    );
  },
  mockReset: (): void => executeRaw.mockReset(),
  mockClear: (): void => executeRaw.mockClear(),
  get mock(): { calls: unknown[][] } {
    return executeRaw.mock;
  }
};

const queryMock = {
  mockImplementation: (fn: ExecuteFn): void => {
    queryRaw.mockImplementation(async (sql: unknown, values: unknown) =>
      fn(String(sql), (values as unknown[]) ?? [])
    );
  },
  mockReset: (): void => queryRaw.mockReset(),
  mockClear: (): void => queryRaw.mockClear(),
  get mock(): { calls: unknown[][] } {
    return queryRaw.mock;
  }
};

function rows(result: unknown[]) {
  return [result, []] as unknown;
}
function header(result: Record<string, unknown> = { affectedRows: 1, insertId: 1 }) {
  return [result, []] as unknown;
}

const SUPER = { id: 1, phone: '+8801700000000', name: 'Owner Admin', status: 'active', deleted_at: null };
const UPAZILA = { id: 110, phone: '+8801711111110', name: 'Upazila Mod', status: 'active', deleted_at: null };
const UNION_MOD = { id: 130, phone: '+8801733333333', name: 'Union Mod', status: 'active', deleted_at: null };
const DONOR = { id: 300, phone: '+8801755555555', name: 'Donor One', status: 'active', deleted_at: null };

const SUPER_ROLES: RoleSnapshot[] = [{ role: 'super_admin', scope_type: 'country', scope_id: null }];
const UPAZILA_ROLES: RoleSnapshot[] = [{ role: 'upazila_mod', scope_type: 'upazila', scope_id: 400 }];
const UNION_ROLES: RoleSnapshot[] = [{ role: 'union_mod', scope_type: 'union', scope_id: 900 }];

function rolesFor(userId: number): RoleSnapshot[] {
  if (userId === 1) return SUPER_ROLES;
  if (userId === 110) return UPAZILA_ROLES;
  if (userId === 130) return UNION_ROLES;
  return [];
}

const USERS: Record<number, typeof SUPER> = { 1: SUPER, 110: UPAZILA, 130: UNION_MOD, 300: DONOR };

function baseDispatch(sql: string, values: unknown[]): unknown[] | null {
  if (sql.includes('FROM users WHERE id = ? LIMIT 1')) {
    const id = Number(values[0]);
    return USERS[id] ? [USERS[id]] : [];
  }
  if (sql.includes('FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1')) {
    const id = Number(values[0]);
    return USERS[id] ? [USERS[id]] : [];
  }
  if (sql.includes('FROM role_assignments WHERE user_id')) {
    return rolesFor(Number(values[0]));
  }
  return null;
}

function mockWith(custom: ExecuteFn): void {
  executeMock.mockImplementation((sql, values) => {
    const base = baseDispatch(sql, values);
    if (base !== null) return rows(base);
    return custom(sql, values);
  });
  queryMock.mockImplementation((sql, values) => {
    return custom(sql, values);
  });
}

function tokenFor(userId: number): string {
  return signAccessToken(userId, rolesFor(userId));
}

const auth = (u: number) => ({ Authorization: `Bearer ${tokenFor(u)}` });

const future = () => new Date(Date.now() + 48 * 3600 * 1000).toISOString();

const SAMPLE_REQUEST: Partial<RequestRow> = {
  id: 9,
  requester_id: 300,
  blood_group: 'O+',
  bags_needed: 2,
  hospital_name: 'Hospital',
  district_id: 3,
  upazila_id: 400,
  union_id: 900,
  is_urgent: 0,
  needed_by: new Date(Date.now() + 86_400_000),
  status: 'active',
  escalated_level: 'union',
  deleted_at: null
} as unknown as RequestRow;

beforeEach(() => {
  executeMock.mockReset();
  queryMock.mockReset();
  clearAssignmentCache();
  vi.mocked(sendMulticastChunks).mockClear();
  mockWith(() => rows([]));
});

describe('Part 7: matching', () => {
  it('request creation succeeds even when the donor match query fails', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('FROM users u') && sql.includes('JOIN districts')) {
        throw new Error('match query exploded');
      }
      if (sql.includes('SELECT id FROM upazilas')) return rows([{ id: 400 }]);
      if (sql.includes('SELECT id FROM unions')) return rows([{ id: 900 }]);
      if (sql.includes('COUNT(*) AS c FROM blood_requests WHERE requester_id')) return rows([{ c: 0 }]);
      if (sql.includes('INSERT INTO blood_requests')) return header({ insertId: 9 });
      if (sql.includes('FROM blood_requests WHERE id = ? LIMIT 1')) return rows([SAMPLE_REQUEST]);
      if (sql.includes('INSERT INTO audit_logs')) return header();
      if (sql.includes('INSERT INTO notifications')) return header();
      if (sql.includes('SELECT DISTINCT ra.user_id')) return rows([]);
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/requests')
      .set(auth(300))
      .send({
        blood_group: 'O+',
        bags: 2,
        hospital_name: 'Hospital',
        district_id: 3,
        upazila_id: 400,
        union_id: 900,
        contact_phone: '+8801755555555',
        needed_by: future()
      });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('match query dedupes with INSERT IGNORE and enforces the daily quiet limit', async () => {
    mockWith((sql) => {
      if (sql.includes('FROM users u') && sql.includes('JOIN districts')) {
        return rows([{ id: 300, language: 'bn', district_name_bn: 'Rajshahi' }]);
      }
      if (sql.includes('INSERT IGNORE INTO request_notifications')) return header();
      if (sql.includes('FROM users WHERE id IN')) return rows([]);
      if (sql.includes('INSERT INTO notifications')) return header();
      return rows([]);
    });
    await notifyMatchingDonors(SAMPLE_REQUEST as RequestRow);
    const insertCalls = queryMock.mock.calls.filter((c) => String(c[0]).includes('INSERT IGNORE INTO request_notifications'));
    expect(insertCalls.length).toBeGreaterThan(0);
    const selectCalls = queryMock.mock.calls.filter((c) => String(c[0]).includes('FROM request_notifications rn2'));
    expect(selectCalls.length).toBeGreaterThan(0);
    const quietParam = selectCalls[0][1] as unknown[];
    expect(quietParam).toContain(5);
  });

  it('cleans up invalid FCM tokens reported by Firebase', async () => {
    vi.mocked(sendMulticastChunks).mockResolvedValue({
      successCount: 1,
      failureCount: 1,
      invalidTokens: ['dead-token']
    });

    const { pushToFcmTokens } = await import('../src/modules/notifications/notify');
    mockWith((sql) => {
      if (sql.includes('FROM users WHERE id IN')) {
        return rows([{ fcm_token: 'dead-token' }, { fcm_token: 'good-token' }]);
      }
      if (sql.includes('UPDATE users SET fcm_token = NULL')) return header();
      return rows([]);
    });

    await pushToFcmTokens(['dead-token'], 'BLOOD_REQUEST_MATCH', 't', 'b');
    const updates = queryMock.mock.calls.filter((c) => String(c[0]).includes('UPDATE users SET fcm_token = NULL'));
    expect(updates.length).toBe(1);
    expect(updates[0][1]).toEqual(['dead-token']);
  });
});

describe('Part 7: broadcasts', () => {
  it('a union_mod cannot broadcast beyond the own union', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/v1/admin/broadcasts')
      .set(auth(130))
      .send({ title: 'Test', body: 'Body text', scope_type: 'district', scope_id: 3 });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('OUT_OF_SCOPE');
  });

  it('non-super broadcasts are pending until super_admin approves, then sent', async () => {
    const app = buildApp();
    let broadcastRow: Record<string, unknown> | null = null;

    mockWith((sql, values) => {
      if (sql.includes('SELECT COUNT(*) AS c FROM broadcasts WHERE sent_by')) return rows([{ c: 0 }]);
      if (sql.includes('INSERT INTO broadcasts')) {
        return header({ insertId: 55 });
      }
      if (sql.includes('INSERT INTO audit_logs')) return header();
      if (sql.includes('FROM broadcasts WHERE id = ? FOR UPDATE')) {
        return rows([
          {
            id: 55,
            title: 'Camp tomorrow',
            body: 'Bring ID',
            audience: 'union',
            district_id: 3,
            upazila_id: 400,
            union_id: 900,
            blood_group: null,
            status: 'pending',
            sent_by: 130,
            approved_by: null,
            recipient_count: 0,
            review_reason: null,
            reviewed_at: null,
            sent_at: null,
            created_at: new Date()
          }
        ]) as unknown;
      }
      if (sql.includes('SELECT u.id FROM users u')) return rows([{ id: 300 }]);
      if (sql.includes('INSERT INTO notifications')) return header();
      if (sql.includes('UPDATE broadcasts SET status')) {
        broadcastRow = { status: 'sent', recipient_count: 1 };
        return header();
      }
      if (sql.includes('FROM broadcasts WHERE id = ?')) {
        return rows([broadcastRow ?? { id: 55, status: 'pending', recipient_count: 0 }]);
      }
      if (sql.includes('SELECT b.*')) return rows([]);
      return rows([]);
    });

    const created = await request(app)
      .post('/api/v1/admin/broadcasts')
      .set(auth(130))
      .send({ title: 'Camp tomorrow', body: 'Bring ID', scope_type: 'union', scope_id: 900 });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('pending');

    const approved = await request(app)
      .post('/api/v1/admin/broadcasts/55/approve')
      .set(auth(1));
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('sent');
    expect(approved.body.data.recipient_count).toBe(1);
  });

  it('enforces the daily broadcast limit', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('SELECT COUNT(*) AS c FROM broadcasts WHERE sent_by')) return rows([{ c: 3 }]);
      return rows([]);
    });
    const res = await request(app)
      .post('/api/v1/admin/broadcasts')
      .set(auth(130))
      .send({ title: 'One too many', body: 'Body text', scope_type: 'union', scope_id: 900 });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('broadcast_limit_reached');
  });
});

describe('Part 7: audit log visibility', () => {
  it('a union_mod only sees own actions; super_admin sees everything', async () => {
    const app = buildApp();

    mockWith((sql) => {
      if (sql.includes('FROM audit_logs l')) {
        return rows([{ id: 1, actor_id: 130, action: 'request.hidden' }]);
      }
      return rows([]);
    });

    const asUnion = await request(app).get('/api/v1/admin/audit-logs').set(auth(130));
    expect(asUnion.status).toBe(200);
    const allCalls = [...executeMock.mock.calls, ...queryMock.mock.calls];
    const unionSql = allCalls.find((c) => String(c[0]).includes('FROM audit_logs l'));
    expect(String(unionSql?.[0])).toContain('l.actor_id = ?');
    const unionParams = unionSql?.[1] as unknown[];
    expect(unionParams).toContain(130);
    expect(asUnion.body.data.items.length).toBe(1);

    executeMock.mockClear();
    queryMock.mockClear();
    const asSuper = await request(app).get('/api/v1/admin/audit-logs').set(auth(1));
    expect(asSuper.status).toBe(200);
    const allCalls2 = [...executeMock.mock.calls, ...queryMock.mock.calls];
    const superSql = allCalls2.find((c) => String(c[0]).includes('FROM audit_logs l'));
    expect(String(superSql?.[0])).toContain('1 = 1');
  });
});

describe('Part 7: events', () => {
  const eventRow: Record<string, unknown> = {
    id: 7,
    title_bn: 'রক্তদান ক্যাম্প',
    title_en: 'Blood camp',
    event_type: 'blood_camp',
    venue: 'Hall',
    district_id: 3,
    upazila_id: 400,
    union_id: 900,
    starts_at: new Date(Date.now() + 5 * 86_400_000),
    ends_at: null,
    status: 'pending',
    created_by: 130,
    approved_by: null,
    deleted_at: null
  };

  it('union_mod creates a pending event; upazila_mod approves; same-level role cannot approve', async () => {
    const app = buildApp();
    let current = { ...eventRow };

    mockWith((sql) => {
      if (sql.includes('INSERT INTO events')) return header({ insertId: 7 });
      if (sql.includes('INSERT INTO audit_logs')) return header();
      if (sql.includes('FROM events WHERE id = ?')) return rows([current]);
      if (sql.includes('UPDATE events SET status')) {
        current = { ...current, status: 'approved', approved_by: 110 };
        return header();
      }
      if (sql.includes('SELECT role FROM role_assignments')) return rolesFor(130);
      if (sql.includes('SELECT id FROM users WHERE')) return rows([]);
      if (sql.includes('INSERT INTO notifications')) return header();
      if (sql.includes('FROM event_interests')) return rows([{ c: 0 }]);
      return rows([]);
    });

    const created = await request(app)
      .post('/api/v1/admin/events')
      .set(auth(130))
      .send({
        title_bn: 'রক্তদান ক্যাম্প',
        event_type: 'blood_camp',
        venue: 'Hall',
        district_id: 3,
        upazila_id: 400,
        union_id: 900,
        starts_at: future()
      });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('pending');

    const denied = await request(app).post('/api/v1/admin/events/7/approve').set(auth(130));
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN_ROLE');

    const approved = await request(app).post('/api/v1/admin/events/7/approve').set(auth(110));
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('approved');
  });

  it('users can mark interest on an approved event', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('FROM events WHERE id = ?')) return rows([{ ...eventRow, status: 'approved' }]);
      if (sql.includes('INSERT IGNORE INTO event_interests')) return header();
      return rows([]);
    });
    const res = await request(app).post('/api/v1/events/7/interest').set(auth(300));
    expect(res.status).toBe(200);
    expect(res.body.data.interested).toBe(true);
  });
});

describe('Part 7: notifications endpoints', () => {
  it('lists notifications with unread meta and supports read-all', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('FROM notifications') && sql.includes('ORDER BY')) {
        return rows([{ id: 5, type: 'BROADCAST', title: 't', body: null, is_read: 0, created_at: new Date() }]);
      }
      if (sql.includes('COUNT(*) AS total')) return rows([{ total: 1, unread: 1 }]);
      if (sql.includes('UPDATE notifications SET is_read = 1')) return header({ affectedRows: 1 });
      return rows([]);
    });

    const list = await request(app).get('/api/v1/notifications').set(auth(300));
    expect(list.status).toBe(200);
    expect(list.body.meta.unread_count).toBe(1);
    expect(list.body.data.items.length).toBe(1);

    const readAll = await request(app).post('/api/v1/notifications/read-all').set(auth(300));
    expect(readAll.status).toBe(200);
    expect(readAll.body.data.updated).toBe(1);
  });
});

describe('Part 7: reports API', () => {
  it('moderator reviews a report with dismiss and the reporter is notified', async () => {
    const app = buildApp();
    const reportRow = {
      id: 12,
      reporter_id: 300,
      target_type: 'blood_request',
      target_id: 9,
      reason: 'fake',
      details: null,
      status: 'pending',
      district_id: 3,
      upazila_id: 400,
      union_id: 900
    };
    mockWith((sql) => {
      if (sql.includes('FROM reports r') && sql.includes('WHERE r.id = ?')) return rows([reportRow]);
      if (sql.includes('FROM reports')) return rows([reportRow]);
      if (sql.includes("UPDATE blood_requests SET status = 'hidden'")) return header();
      if (sql.includes('SELECT requester_id FROM blood_requests')) return rows([{ requester_id: 300 }]);
      if (sql.includes('FROM users WHERE id IN')) return rows([{ language: 'bn' }]);
      if (sql.includes('UPDATE reports SET status')) {
        reportRow.status = 'reviewed';
        return header();
      }
      if (sql.includes('INSERT INTO audit_logs')) return header();
      if (sql.includes('INSERT INTO notifications')) return header();
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/admin/reports/12/review')
      .set(auth(130))
      .send({ action: 'hide_request', note: 'fake post' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('reviewed');

    const audits = [...executeMock.mock.calls, ...queryMock.mock.calls].filter((c) => String(c[0]).includes('INSERT INTO audit_logs'));
    const hideAudit = audits.find((c) => (c[1] as unknown[])[2] === 'request.hidden_from_report');
    expect(hideAudit).toBeTruthy();
  });

  it('a user cannot report themselves', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/v1/users/300/report')
      .set(auth(300))
      .send({ reason: 'fake account' });
    expect(res.status).toBe(422);
  });
});
