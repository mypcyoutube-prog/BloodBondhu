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
  verifyFirebaseIdToken: vi.fn()
}));

import { pool } from '../src/config/db';
import { buildApp } from '../src/app';
import { signAccessToken, RoleSnapshot } from '../src/modules/auth/token.service';
import { clearAssignmentCache } from '../src/modules/roles/scope.service';

const executeRaw = pool.execute as unknown as {
  mockImplementation: (fn: unknown) => void;
  mockReset: () => void;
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
  get mock(): { calls: unknown[][] } {
    return executeRaw.mock;
  }
};

const OWNER = { id: 300, phone: '+8801755555555', name: 'Owner', status: 'active', deleted_at: null };
const LEADER = { id: 100, phone: '+8801711111111', name: 'Leader', status: 'active', deleted_at: null };
const UPAZILA = { id: 110, phone: '+8801711111110', name: 'Upazila Mod', status: 'active', deleted_at: null };
const UNION_MOD = { id: 130, phone: '+8801733333333', name: 'Union Mod', status: 'active', deleted_at: null };
const SUPER = { id: 1, phone: '+8801700000000', name: 'Owner Admin', status: 'active', deleted_at: null };

const LEADER_ROLES: RoleSnapshot[] = [{ role: 'district_leader', scope_type: 'district', scope_id: 3 }];
const UPAZILA_ROLES: RoleSnapshot[] = [{ role: 'upazila_mod', scope_type: 'upazila', scope_id: 400 }];
const UNION_ROLES: RoleSnapshot[] = [{ role: 'union_mod', scope_type: 'union', scope_id: 900 }];
const SUPER_ROLES: RoleSnapshot[] = [{ role: 'super_admin', scope_type: 'country', scope_id: null }];

function rolesFor(userId: number): RoleSnapshot[] {
  if (userId === 1) return SUPER_ROLES;
  if (userId === 100) return LEADER_ROLES;
  if (userId === 110) return UPAZILA_ROLES;
  if (userId === 130) return UNION_ROLES;
  return [];
}

function rows(result: unknown[]) {
  return [result, []] as unknown;
}
function header(result: Record<string, unknown>) {
  return [result, []] as unknown;
}

const REQUEST_IN_SCOPE = {
  id: 9,
  requester_id: 300,
  patient_name: 'Patient',
  blood_group: 'O+',
  bags_needed: 2,
  hospital_id: null,
  hospital_name: 'Hospital',
  district_id: 3,
  upazila_id: 400,
  union_id: 900,
  contact_phone: '+8801755555555',
  note: null,
  is_urgent: 0,
  needed_by: new Date(Date.now() + 86_400_000),
  status: 'active',
  escalated_level: 'union',
  deleted_at: null,
  created_at: new Date()
};

const future = () => new Date(Date.now() + 48 * 3600 * 1000).toISOString();

beforeEach(() => {
  executeMock.mockReset();
  clearAssignmentCache();
});

function baseDispatch(sql: string, values: unknown[]): unknown[] | null {
  if (sql.includes('FROM users WHERE id = ? LIMIT 1')) {
    const id = Number(values[0]);
    const found = [OWNER, LEADER, UPAZILA, UNION_MOD, SUPER].find((u) => u.id === id);
    return found ? [found] : [];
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
}

describe('request lifecycle', () => {
  it('rejects invalid status transitions (hide a non-active request)', async () => {
    const app = buildApp();
    mockWith(() => rows([]));
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM blood_requests WHERE id = ? LIMIT 1')) {
        return rows([{ ...REQUEST_IN_SCOPE, status: 'hidden' }]);
      }
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/admin/requests/9/hide')
      .set('Authorization', `Bearer ${signAccessToken(100, LEADER_ROLES)}`)
      .send({ reason: 'ভুয়া তথ্য' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('invalid_state');
  });

  it('public feed never serves hidden/delete_requested/deleted items', async () => {
    const app = buildApp();
    mockWith(() => rows([]));

    for (const status of ['hidden', 'delete_requested', 'deleted']) {
      const res = await request(app)
        .get('/api/v1/requests')
        .query({ status })
        .set('Authorization', `Bearer ${signAccessToken(300, [])}`);
      expect(res.status).toBe(422);
    }

    mockWith((sql) => {
      if (sql.includes('SELECT COUNT(*) AS total FROM blood_requests')) return rows([{ total: 0 }]);
      return rows([]);
    });
    const res = await request(app)
      .get('/api/v1/requests')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`);
    expect(res.status).toBe(200);
    const feedSql = executeMock.mock.calls
      .map((c) => String(c[0]))
      .find((s) => s.includes('FROM blood_requests'));
    expect(feedSql).toContain('status = ?');
  });

  it('owner cannot respond to own request (422 own_request)', async () => {
    const app = buildApp();
    mockWith(() => rows([]));
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM blood_requests WHERE id = ? LIMIT 1')) return rows([REQUEST_IN_SCOPE]);
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/requests/9/respond')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`)
      .send({});

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('own_request');
  });

  it('enforces the daily request creation limit (429)', async () => {
    const app = buildApp();
    mockWith(() => rows([]));
    mockWith((sql, values) => {
      if (sql.includes('SELECT status FROM users WHERE id = ?')) return rows([{ status: 'active' }]);
      if (sql.includes('SELECT id FROM upazilas WHERE id = ? AND district_id = ?')) return rows([{ id: 400 }]);
      if (sql.includes("role = 'super_admin'")) return rows([]);
      if (sql.includes('created_at >= CURDATE()')) return rows([{ c: 3 }]);
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`)
      .send({
        blood_group: 'O+',
        bags: 2,
        hospital_name: 'Hospital',
        district_id: 3,
        upazila_id: 400,
        contact_phone: '+8801755555555',
        needed_by: future()
      });

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('request_limit_reached');
  });

  it('auto-hides a request after the report threshold is reached and audits as system', async () => {
    const app = buildApp();
    mockWith(() => rows([]));
    let reportCount = 0;
    mockWith((sql, values) => {
      if (sql.includes('SELECT * FROM blood_requests WHERE id = ? LIMIT 1')) return rows([REQUEST_IN_SCOPE]);
      if (sql.includes('INSERT INTO reports')) return rows([]);
      if (sql.includes('SET reported_count = reported_count + 1')) return rows([]);
      if (sql.includes('SELECT reported_count, status FROM blood_requests')) {
        reportCount += 1;
        return rows([{ reported_count: reportCount, status: 'active' }]);
      }
      if (sql.includes('INSERT INTO audit_logs')) return rows([]);
      if (sql.includes('FROM role_assignments')) {
        return rows(Number(values[0]) === 100 ? LEADER_ROLES : []);
      }
      return rows([]);
    });

    for (let i = 0; i < 2; i += 1) {
      const res = await request(app)
        .post('/api/v1/requests/9/report')
        .set('Authorization', `Bearer ${signAccessToken(300, [])}`)
        .send({ reason: 'ভুয়া' });
      expect(res.status).toBe(201);
    }

    const res = await request(app)
      .post('/api/v1/requests/9/report')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`)
      .send({ reason: 'ভুয়া' });
    expect(res.status).toBe(201);

    const autoHide = executeMock.mock.calls.find(
      (c) => String(c[0]).includes("SET status = 'hidden'") && String(c[0]).includes('auto_hidden_reports')
    );
    expect(autoHide).toBeTruthy();
    const systemAudit = executeMock.mock.calls.find(
      (c: unknown[]) => String(c[0]).includes('INSERT INTO audit_logs') && (c[1] as unknown[])?.[2] === 'request.auto_hidden'
    );
    expect(systemAudit).toBeTruthy();
    expect((systemAudit?.[1] as unknown[])?.[1]).toBe('system');
  });
});

describe('moderation and delete queue', () => {
  it('moderator cannot hide a request outside their scope (403)', async () => {
    const app = buildApp();
    mockWith(() => rows([]));
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM blood_requests WHERE id = ? LIMIT 1')) {
        return rows([{ ...REQUEST_IN_SCOPE, district_id: 5, upazila_id: 500, union_id: null }]);
      }
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/admin/requests/9/hide')
      .set('Authorization', `Bearer ${signAccessToken(100, LEADER_ROLES)}`)
      .send({ reason: 'ভুয়া তথ্য' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('OUT_OF_SCOPE');
  });

  it.each([100, 110, 130])(
    'non-super_admin user %i gets 403 on delete approve, reject and purge',
    async (userId) => {
      const app = buildApp();
      mockWith(() => rows([]));

      const approve = await request(app)
        .post('/api/v1/admin/delete-requests/9/approve')
        .set('Authorization', `Bearer ${signAccessToken(userId, rolesFor(userId))}`);
      expect(approve.status).toBe(403);
      expect(approve.body.error.code).toBe('FORBIDDEN_ROLE');

      const reject = await request(app)
        .post('/api/v1/admin/delete-requests/9/reject')
        .set('Authorization', `Bearer ${signAccessToken(userId, rolesFor(userId))}`)
        .send({ reason: 'না' });
      expect(reject.status).toBe(403);

      const purge = await request(app)
        .post('/api/v1/admin/requests/9/purge')
        .set('Authorization', `Bearer ${signAccessToken(userId, rolesFor(userId))}`);
      expect(purge.status).toBe(403);
    }
  );

  it('super_admin approves a pending delete request (soft delete)', async () => {
    const app = buildApp();
    mockWith(() => rows([]));
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM delete_requests WHERE id = ? LIMIT 1')) {
        return rows([
          { id: 9, target_type: 'blood_request', target_id: 77, status: 'pending', requested_by: 300, reason: 'ভুয়া' }
        ]);
      }
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/admin/delete-requests/9/approve')
      .set('Authorization', `Bearer ${signAccessToken(1, SUPER_ROLES)}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('approved');
    const softDelete = executeMock.mock.calls.find((c) =>
      String(c[0]).includes("SET status = 'deleted'")
    );
    expect(softDelete).toBeTruthy();
    expect(softDelete?.[1]).toEqual([77]);
  });

  it('super_admin rejects a delete request and the request returns to active', async () => {
    const app = buildApp();
    mockWith(() => rows([]));
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM delete_requests WHERE id = ? LIMIT 1')) {
        return rows([
          { id: 9, target_type: 'blood_request', target_id: 77, status: 'pending', requested_by: 300, reason: 'ভুয়া' }
        ]);
      }
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/admin/delete-requests/9/reject')
      .set('Authorization', `Bearer ${signAccessToken(1, SUPER_ROLES)}`)
      .send({ reason: 'যথেষ্ট কারণ নেই' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('rejected');
    const restore = executeMock.mock.calls.find((c) =>
      String(c[0]).includes("status = 'delete_requested'")
    );
    expect(restore).toBeTruthy();
  });
});

describe('escalation', () => {
  it('escalates union -> district when the upazila has no moderator, and auto-closes expired', async () => {
    const app = buildApp();
    const { runEscalationTick } = await import('../src/modules/requests/escalation.job');
    mockWith((sql, values) => {
      if (sql.includes('GET_LOCK')) return rows([{ l: 1 }]);
      if (sql.includes('RELEASE_LOCK')) return rows([{ l: 1 }]);
      if (sql.includes("escalated_level = ?") && sql.includes('updated_at <')) {
        return rows(values[0] === 'union' ? [{ id: 9, district_id: 3, upazila_id: 400, union_id: 900 }] : []);
      }
      if (sql.includes("SET escalated_level = ?")) return header({ affectedRows: 1 });
      if (sql.includes("SELECT DISTINCT user_id FROM role_assignments")) {
        if (values[0] === 'upazila') return rows([]);
        return rows([{ user_id: 100 }]);
      }
      if (sql.includes("SET status = 'closed'")) return header({ affectedRows: 2 });
      if (sql.includes('INSERT INTO audit_logs')) return rows([]);
      return rows([]);
    });

    const result = await runEscalationTick();

    expect(result.escalated).toBe(1);
    expect(result.closed).toBe(2);
    const escalation = executeMock.mock.calls.find((c) =>
      String(c[0]).includes('SET escalated_level = ?')
    );
    expect(escalation?.[1]).toEqual(['district', 9, 'union']);
    const systemAudit = executeMock.mock.calls.find(
      (c: unknown[]) => String(c[0]).includes('INSERT INTO audit_logs') && (c[1] as unknown[])?.[2] === 'request.escalated'
    );
    expect(systemAudit).toBeTruthy();
    expect((systemAudit?.[1] as unknown[])?.[1]).toBe('system');
  });
});
