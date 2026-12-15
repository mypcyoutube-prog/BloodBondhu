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
  sendMulticastChunks: vi.fn(async (tokens: string[]) => ({ invalidTokens: [] }))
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
const queryRaw = pool.query as unknown as {
  mockImplementation: (fn: unknown) => void;
  mockReset: () => void;
  mock: { calls: unknown[][] };
};

type ExecuteFn = (sql: string, values: unknown[]) => unknown;

const SUPER = { id: 1, phone: '+8801700000000', name: 'Owner Admin', status: 'active', deleted_at: null };
const LEADER = { id: 100, phone: '+8801711111111', name: 'Leader', status: 'active', deleted_at: null };
const UPAZILA = { id: 110, phone: '+8801711111110', name: 'Upazila Mod', status: 'active', deleted_at: null };
const UNION_MOD = { id: 130, phone: '+8801733333333', name: 'Union Mod', status: 'active', deleted_at: null };
const UNION_MOD2 = { id: 140, phone: '+8801744444444', name: 'Union Mod 2', status: 'active', deleted_at: null };
const USER = { id: 300, phone: '+8801755555555', name: 'User', status: 'active', deleted_at: null };

const SUPER_ROLES: RoleSnapshot[] = [{ role: 'super_admin', scope_type: 'country', scope_id: null }];
const LEADER_ROLES: RoleSnapshot[] = [{ role: 'district_leader', scope_type: 'district', scope_id: 3 }];
const UPAZILA_ROLES: RoleSnapshot[] = [{ role: 'upazila_mod', scope_type: 'upazila', scope_id: 400 }];
const UNION_ROLES: RoleSnapshot[] = [{ role: 'union_mod', scope_type: 'union', scope_id: 900 }];

const USER_AREAS: Record<number, { district_id: number | null; upazila_id: number | null; union_id: number | null }> = {
  1: { district_id: null, upazila_id: null, union_id: null },
  100: { district_id: 3, upazila_id: null, union_id: null },
  110: { district_id: 3, upazila_id: 400, union_id: null },
  130: { district_id: 3, upazila_id: 400, union_id: 900 },
  140: { district_id: 3, upazila_id: 400, union_id: 900 },
  300: { district_id: 3, upazila_id: 400, union_id: 900 }
};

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
function header(result: Record<string, unknown> = { insertId: 55, affectedRows: 1 }) {
  return [result, []] as unknown;
}

const settings: Record<string, string> = {
  notice_approval_required: 'true',
  max_pinned_per_scope: '3',
  notice_default_expiry_days: '7',
  max_broadcasts_per_day: '3'
};

beforeEach(() => {
  executeRaw.mockReset();
  queryRaw.mockReset();
  clearAssignmentCache();
  for (const k of Object.keys(settings)) settings[k] = { notice_approval_required: 'true', max_pinned_per_scope: '3', notice_default_expiry_days: '7', max_broadcasts_per_day: '3' }[k]!;
});

function baseDispatch(sql: string, values: unknown[]): unknown[] | null {
  if (sql.includes('SELECT id, phone, name, status, deleted_at FROM users WHERE id = ? LIMIT 1')) {
    const id = Number(values[0]);
    const found = [SUPER, LEADER, UPAZILA, UNION_MOD, UNION_MOD2, USER].find((u) => u.id === id);
    return found ? [found] : [];
  }
  if (sql.includes('SELECT district_id, upazila_id, union_id FROM users WHERE id = ? LIMIT 1')) {
    return [USER_AREAS[Number(values[0])] ?? { district_id: null, upazila_id: null, union_id: null }];
  }
  if (sql.includes('FROM role_assignments WHERE user_id')) {
    return rolesFor(Number(values[0]));
  }
  if (sql.includes('FROM app_settings WHERE setting_key = ?')) {
    const key = String(values[0]);
    return key in settings ? [{ setting_key: key, setting_value: settings[key] }] : [];
  }
  return null;
}

function mockWith(custom: ExecuteFn): void {
  const impl = (sql: unknown, values: unknown) => {
    const base = baseDispatch(String(sql), (values as unknown[]) ?? []);
    if (base !== null) return rows(base);
    return custom(String(sql), (values as unknown[]) ?? []) ?? rows([]);
  };
  executeRaw.mockImplementation(impl);
  queryRaw.mockImplementation(impl);
}

const auth = (id: number, roles: RoleSnapshot[]) => `Bearer ${signAccessToken(id, roles)}`;

const VALID_NOTICE = {
  title: 'রক্তদান কর্মসূচি',
  body: 'শুক্রবার সকাল ১০টায় ইউনিয়ন পরিষদে রক্তদান কর্মসূচি।',
  type: 'event',
  scope_level: 'union',
  district_id: 3,
  upazila_id: 400,
  union_id: 900,
  status: 'published'
};

describe('notices — user feed', () => {
  it('scopes the feed to the caller area and orders pinned first', async () => {
    const app = buildApp();
    mockWith(() => rows([]));

    const res = await request(app)
      .get('/api/v1/notices')
      .set('Authorization', auth(300, []));

    expect(res.status).toBe(200);
    const feedSql = queryRaw.mock.calls
      .map((c) => String(c[0]))
      .find((s) => s.includes('FROM notices') && s.includes('ORDER BY'));
    expect(feedSql).toContain("scope_level = 'national'");
    expect(feedSql).toContain("scope_level = 'union' AND union_id = ?");
    expect(feedSql).toContain("status = 'published'");
    expect(feedSql).toContain('deleted_at IS NULL');
    expect(feedSql).toContain('expires_at IS NULL OR expires_at > NOW()');
    expect(feedSql).toContain('ORDER BY is_pinned DESC, starts_at DESC, id DESC');
  });

  it('expired and hidden items are never returned by the feed SQL', async () => {
    const app = buildApp();
    mockWith(() => rows([]));
    await request(app).get('/api/v1/notices').set('Authorization', auth(300, []));
    const feedSql = queryRaw.mock.calls.map((c) => String(c[0])).find((s) => s.includes('FROM notices'));
    expect(feedSql).toContain("status = 'published'");
    expect(feedSql).toContain('expires_at IS NULL OR expires_at > NOW()');
  });

  it('public feed filters by display mode (banner / ticker) for the website', async () => {
    const app = buildApp();
    mockWith(() => rows([]));

    const res = await request(app).get('/api/v1/public/notices?display=banner&limit=5');
    expect(res.status).toBe(200);
    const sql = queryRaw.mock.calls.map((c) => String(c[0])).find((x) => x.includes('FROM notices'));
    expect(sql).toContain("scope_level IN ('national', 'district')");
    expect(sql).toContain('display_mode = ?');
    const params = queryRaw.mock.calls.find((c) => String(c[0]).includes('FROM notices'))![1] as unknown[];
    expect(params).toContain('banner');
  });

  it('IDOR: /notices/:id outside the caller scope is 404', async () => {
    const app = buildApp();
    mockWith(() => rows([]));

    const res = await request(app)
      .get('/api/v1/notices/7')
      .set('Authorization', auth(130, []));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });

  it('detail within scope returns the notice', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('FROM notices') && sql.includes('LIMIT 1')) {
        return rows([{ id: 7, title: 'নোটিশ', status: 'published', type: 'general', scope_level: 'union' }]);
      }
      return rows([]);
    });

    const res = await request(app)
      .get('/api/v1/notices/7')
      .set('Authorization', auth(130, []));

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(7);
  });

  it('marks a notice read (idempotent insert)', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('SELECT id FROM notices WHERE id = ?')) return rows([{ id: 7 }]);
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/notices/7/read')
      .set('Authorization', auth(300, []));

    expect(res.status).toBe(200);
    expect(res.body.data.read).toBe(true);
  });
});

describe('notices — admin create and scope rules', () => {
  it('union_mod cannot publish to a district (OUT_OF_SCOPE)', async () => {
    const app = buildApp();
    mockWith(() => rows([]));

    const res = await request(app)
      .post('/api/v1/admin/notices')
      .set('Authorization', auth(130, []))
      .send({ ...VALID_NOTICE, scope_level: 'district', upazila_id: null, union_id: null });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('OUT_OF_SCOPE');
  });

  it('union_mod cannot create national notices', async () => {
    const app = buildApp();
    mockWith(() => rows([]));

    const res = await request(app)
      .post('/api/v1/admin/notices')
      .set('Authorization', auth(130, []))
      .send({ ...VALID_NOTICE, scope_level: 'national', district_id: null, upazila_id: null, union_id: null });

    expect(res.status).toBe(403);
  });

  it('super_admin publishes immediately when approval is required', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.startsWith('INSERT INTO notices')) return header({ insertId: 55 });
      if (sql.includes('SELECT district_id FROM upazilas')) return rows([{ district_id: 3 }]);
      if (sql.includes('SELECT upazila_id FROM unions')) return rows([{ upazila_id: 400 }]);
      if (sql.includes('SELECT COUNT(*) AS c FROM notices')) return rows([{ c: 0 }]);
      if (sql.includes("type = 'urgent'")) return rows([]);
      if (sql.includes('FROM audit_logs')) return rows([{ c: 0 }]);
      if (sql.includes('SELECT * FROM notices WHERE id = ?')) {
        return rows([{ id: 55, ...VALID_NOTICE, is_pinned: 0, status: 'published' }]);
      }
      return null;
    });

    const res = await request(app)
      .post('/api/v1/admin/notices')
      .set('Authorization', auth(1, []))
      .send(VALID_NOTICE);

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('published');
  });

  it('union_mod goes to pending_approval when notice_approval_required=true', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.startsWith('INSERT INTO notices')) return header({ insertId: 56 });
      if (sql.includes('SELECT district_id FROM upazilas')) return rows([{ district_id: 3 }]);
      if (sql.includes('SELECT upazila_id FROM unions')) return rows([{ upazila_id: 400 }]);
      if (sql.includes("type = 'urgent'")) return rows([]);
      if (sql.includes('FROM audit_logs')) return rows([{ c: 0 }]);
      if (sql.includes('SELECT * FROM notices WHERE id = ?')) {
        return rows([{ id: 56, ...VALID_NOTICE, status: 'pending_approval' }]);
      }
      return null;
    });

    const res = await request(app)
      .post('/api/v1/admin/notices')
      .set('Authorization', auth(130, []))
      .send(VALID_NOTICE);

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('pending_approval');
    const insert = executeRaw.mock.calls
      .map((c): [string, unknown[]] => [String(c[0]), c[1] as unknown[]])
      .find(([s]) => s.startsWith('INSERT INTO notices'));
    expect(insert![1][10]).toBe('pending_approval');
  });

  it('HTML in title/body is sanitized away', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.startsWith('INSERT INTO notices')) return header({ insertId: 57 });
      if (sql.includes('SELECT district_id FROM upazilas')) return rows([{ district_id: 3 }]);
      if (sql.includes('SELECT upazila_id FROM unions')) return rows([{ upazila_id: 400 }]);
      if (sql.includes("type = 'urgent'")) return rows([]);
      if (sql.includes('FROM audit_logs')) return rows([{ c: 0 }]);
      if (sql.includes('SELECT * FROM notices WHERE id = ?')) {
        return rows([{ id: 57, status: 'pending_approval' }]);
      }
      return null;
    });

    const res = await request(app)
      .post('/api/v1/admin/notices')
      .set('Authorization', auth(130, []))
      .send({ ...VALID_NOTICE, title: '<script>alert(1)</script>খবর', body: 'লেখা <b>বোল্ড</b>' });

    expect(res.status).toBe(201);
    const insert = executeRaw.mock.calls
      .map((c): [string, unknown[]] => [String(c[0]), c[1] as unknown[]])
      .find(([s]) => s.startsWith('INSERT INTO notices'));
    const values = insert![1];
    expect(String(values[0])).not.toContain('<');
    expect(String(values[1])).not.toContain('<b>');
  });

  it('enforces the pinned cap per scope (pin_limit)', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('SELECT district_id FROM upazilas')) return rows([{ district_id: 3 }]);
      if (sql.includes('SELECT upazila_id FROM unions')) return rows([{ upazila_id: 400 }]);
      if (sql.includes('SELECT COUNT(*) AS c FROM notices')) return rows([{ c: 3 }]);
      return null;
    });

    const res = await request(app)
      .post('/api/v1/admin/notices')
      .set('Authorization', auth(1, []))
      .send({ ...VALID_NOTICE, is_pinned: true });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('pin_limit');
  });
});

const PENDING = {
    id: 70,
    title: 'অপেক্ষমাণ',
    body: 'বডি',
    type: 'general',
    scope_level: 'union',
    district_id: 3,
    upazila_id: 400,
    union_id: 900,
    is_pinned: 0,
    status: 'pending_approval',
    starts_at: new Date(),
    expires_at: null,
    created_by: 130,
    approved_by: null,
    approved_at: null,
    reject_reason: null,
    deleted_at: null,
    created_at: new Date(),
    updated_at: new Date()
};

describe('notices — approval flow', () => {
  it('approve publishes and stamps approved_by', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes("type = 'urgent'")) return rows([]);
      if (sql.includes('FROM audit_logs')) return rows([{ c: 0 }]);
      if (sql.includes('SELECT * FROM notices WHERE id = ? AND deleted_at IS NULL LIMIT 1')) return rows([PENDING]);
      if (sql.includes('UPDATE notices SET status')) return header();
      if (sql.includes('SELECT * FROM notices WHERE id = ?')) {
        return rows([{ ...PENDING, status: 'published', approved_by: 110 }]);
      }
      return null;
    });

    const res = await request(app)
      .post('/api/v1/admin/notices/70/approve')
      .set('Authorization', auth(110, []));

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('published');
    expect(res.body.data.approved_by).toBe(110);
  });

  it('same-rank moderator cannot approve (FORBIDDEN_ROLE)', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM notices WHERE id = ? AND deleted_at IS NULL LIMIT 1')) return rows([PENDING]);
      return null;
    });

    const res = await request(app)
      .post('/api/v1/admin/notices/70/approve')
      .set('Authorization', auth(140, UNION_ROLES));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('reject requires a reason', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM notices WHERE id = ? AND deleted_at IS NULL LIMIT 1')) return rows([PENDING]);
      return null;
    });

    const res = await request(app)
      .post('/api/v1/admin/notices/70/reject')
      .set('Authorization', auth(110, []))
      .send({});

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('validation_error');
  });

  it('reject stores the reason and moves to rejected', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM notices WHERE id = ? AND deleted_at IS NULL LIMIT 1')) return rows([PENDING]);
      if (sql.includes('UPDATE notices SET status')) return header();
      if (sql.includes('SELECT * FROM notices WHERE id = ?')) {
        return rows([{ ...PENDING, status: 'rejected', reject_reason: 'ভুল তথ্য' }]);
      }
      return null;
    });

    const res = await request(app)
      .post('/api/v1/admin/notices/70/reject')
      .set('Authorization', auth(110, []))
      .send({ reason: 'ভুল তথ্য' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('rejected');
    expect(res.body.data.reject_reason).toBe('ভুল তথ্য');
  });
});

describe('notices — admin list and lifecycle', () => {
  it('admin list applies scope filter and status filter', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('COUNT(*)')) return rows([{ c: 0 }]);
      return rows([]);
    });

    const res = await request(app)
      .get('/api/v1/admin/notices?status=pending_approval&type=urgent')
      .set('Authorization', auth(100, []));

    expect(res.status).toBe(200);
    const listSql = queryRaw.mock.calls.map((c) => String(c[0])).find((s) => s.includes('FROM notices n'));
    expect(listSql).toContain('status = ?');
    expect(listSql).toContain('type = ?');
    expect(listSql).toContain('`n`.`district_id` = ?');
  });

  it('hide then restore returns the item to published when approved before', async () => {
    const app = buildApp();
    const hidden = { ...PENDING, status: 'hidden', approved_at: new Date() };
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM notices WHERE id = ? AND deleted_at IS NULL LIMIT 1')) return rows([hidden]);
      if (sql.includes('UPDATE notices SET status = ?')) return header();
      if (sql.includes('SELECT * FROM notices WHERE id = ?')) return rows([{ ...hidden, status: 'published' }]);
      return null;
    });

    const res = await request(app)
      .post('/api/v1/admin/notices/70/restore')
      .set('Authorization', auth(100, []));

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('published');
    const update = executeRaw.mock.calls
      .map((c): [string, unknown[]] => [String(c[0]), c[1] as unknown[]])
      .find(([s]) => s.includes('UPDATE notices SET status = ?'));
    expect(update![1][0]).toBe('published');
  });

  it('soft delete marks deleted_at and audits', async () => {
    const app = buildApp();
    mockWith((sql) => {
      if (sql.includes('SELECT * FROM notices WHERE id = ? AND deleted_at IS NULL LIMIT 1')) return rows([PENDING]);
      if (sql.includes('UPDATE notices SET deleted_at = NOW()')) return header();
      return null;
    });

    const res = await request(app)
      .delete('/api/v1/admin/notices/70')
      .set('Authorization', auth(100, []));

    expect(res.status).toBe(200);
    expect(res.body.data.deleted).toBe(true);
    const audit = executeRaw.mock.calls
      .map((c): [string, unknown[]] => [String(c[0]), c[1] as unknown[]])
      .find(([s]) => s.includes('INSERT INTO audit_logs'));
    expect(audit).toBeTruthy();
    expect(audit![1][2]).toBe('notice.deleted');
  });
});
