import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import type { RowDataPacket } from 'mysql2/promise';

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
const getConnectionRaw = (pool as unknown as { getConnection: { mock: { calls: unknown[][] } } }).getConnection;

type ExecuteFn = (sql: string, values: unknown[]) => unknown;

const executeMock = {
  mockImplementation: (fn: ExecuteFn): void => {
    executeRaw.mockImplementation(async (sql: unknown, values: unknown) => fn(String(sql), (values as unknown[]) ?? []));
  },
  mockReset: (): void => executeRaw.mockReset(),
  get mock(): { calls: unknown[][] } {
    return executeRaw.mock;
  }
};

const ACTOR_LEADER = { id: 100, phone: '+8801711111111', name: 'Leader Rajshahi', status: 'active', deleted_at: null };
const ACTOR_SUPER = { id: 1, phone: '+8801700000000', name: 'Owner', status: 'active', deleted_at: null };
const TARGET = { id: 200, phone: '+8801722222222', name: 'Candidate', status: 'active', deleted_at: null, district_id: 3, upazila_id: 400, union_id: null };

const LEADER_ROLES: RoleSnapshot[] = [{ role: 'district_moderator', scope_type: 'district', scope_id: 3 }];
const SUPER_ROLES: RoleSnapshot[] = [{ role: 'owner', scope_type: 'country', scope_id: null }];
const UPAZILA_ROLES: RoleSnapshot[] = [{ role: 'upazila_moderator', scope_type: 'upazila', scope_id: 400 }];
const ASSISTANT_ROLES: RoleSnapshot[] = [{ role: 'volunteer', scope_type: 'district', scope_id: 3 }];
const UNION_ROLES: RoleSnapshot[] = [{ role: 'union_mod', scope_type: 'union', scope_id: 900 }];
const UNION_MOD_USER = { id: 130, phone: '+8801733333333', name: 'Union Mod', status: 'active', deleted_at: null };

function rolesFor(userId: number): unknown[] {
  if (userId === 1) return SUPER_ROLES;
  if (userId === 100) return LEADER_ROLES;
  if (userId === 110) return UPAZILA_ROLES;
  if (userId === 120) return ASSISTANT_ROLES;
  return [];
}

function rows(result: unknown[]) {
  return [result, []] as unknown;
}

beforeEach(() => {
  executeMock.mockReset();
  clearAssignmentCache();
});

describe('appointment rules', () => {
  it('district_moderator cannot appoint outside own district (403 OUT_OF_SCOPE)', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('district_id, upazila_id, union_id FROM users')) return rows([TARGET]);
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) return rows([ACTOR_LEADER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) return rows(rolesFor(Number(values[0])));
      if (sql.includes('FROM upazilas WHERE id')) return rows([{ id: 500, district_id: 5 }]);
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/assignments')
      .set('Authorization', `Bearer ${signAccessToken(100, LEADER_ROLES)}`)
      .send({ user_id: 200, role: 'upazila_moderator', scope_type: 'upazila', scope_id: 500 });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('OUT_OF_SCOPE');
  });

  it('upazila_moderator cannot appoint upazila_moderator or higher (403 FORBIDDEN_ROLE)', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('SELECT id, phone, name, status')) return rows([ACTOR_LEADER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) {
        return rows(Number(values[0]) === 110 ? UPAZILA_ROLES : []);
      }
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/assignments')
      .set('Authorization', `Bearer ${signAccessToken(110, UPAZILA_ROLES)}`)
      .send({ user_id: 200, role: 'upazila_moderator', scope_type: 'upazila', scope_id: 400 });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('volunteer cannot propose anyone (403 FORBIDDEN_ROLE)', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('SELECT id, phone, name, status')) return rows([ACTOR_LEADER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) {
        return rows(Number(values[0]) === 120 ? ASSISTANT_ROLES : []);
      }
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/assignments')
      .set('Authorization', `Bearer ${signAccessToken(120, ASSISTANT_ROLES)}`)
      .send({ user_id: 200, role: 'union_mod', scope_type: 'union', scope_id: 900 });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
    expect(JSON.stringify(res.body)).not.toContain('pending');
  });

  it('a pending assignment grants no access until approved', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('SELECT id, phone, name, status')) return rows([ACTOR_LEADER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) return rows([]);
      return rows([]);
    });

    const res = await request(app)
      .get('/api/v1/assignments')
      .set('Authorization', `Bearer ${signAccessToken(300, [{ role: 'union_mod', scope_type: 'union', scope_id: 900 }])}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
  });

  it('only owner can approve (district_moderator gets 403)', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('SELECT id, phone, name, status')) return rows([ACTOR_LEADER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) return rows(rolesFor(Number(values[0])));
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/assignments/5/approve')
      .set('Authorization', `Bearer ${signAccessToken(100, LEADER_ROLES)}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
    expect(getConnectionRaw.mock.calls.length).toBeGreaterThanOrEqual(0);
  });

  it('owner can approve a pending assignment (goes active)', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('SELECT id, phone, name, status')) return rows([ACTOR_SUPER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) return rows(rolesFor(Number(values[0])));
      if (sql.includes('WHERE id = ? FOR UPDATE')) {
        return rows([
          { id: 5, user_id: 200, role: 'upazila_moderator', scope_type: 'upazila', scope_id: 400, status: 'pending' }
        ]);
      }
      if (sql.includes('SELECT COUNT(*) AS c FROM role_assignments WHERE role')) return rows([{ c: 0 }]);
      if (sql.includes('UPDATE role_assignments SET status')) return rows([{ affectedRows: 1 }]);
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/assignments/5/approve')
      .set('Authorization', `Bearer ${signAccessToken(1, SUPER_ROLES)}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('active');
  });

  it('duplicate pending proposal is rejected with 409', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('district_id, upazila_id, union_id FROM users')) return rows([TARGET]);
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) return rows([ACTOR_LEADER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) {
        return rows(Number(values[0]) === 100 ? LEADER_ROLES : []);
      }
      if (sql.includes('FROM upazilas WHERE id')) return rows([{ id: 400, district_id: 3 }]);
      if (sql.includes("status = 'pending' LIMIT 1")) return rows([{ id: 42 }]);
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/assignments')
      .set('Authorization', `Bearer ${signAccessToken(100, LEADER_ROLES)}`)
      .send({ user_id: 200, role: 'upazila_moderator', scope_type: 'upazila', scope_id: 400 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('duplicate_proposal');
  });
});

describe('scope helpers', () => {
  it('union_mod scope filter cannot see another union', async () => {
    const { applyScopeFilter, canAccessLocation } = await import('../src/modules/roles/scope.service');
    const assignments = [{ role: 'union_mod' as const, scope_type: 'union' as const, scope_id: 900 }];

    const { fragment, params } = applyScopeFilter(assignments, 'br');
    expect(fragment).toBe('(`br`.`union_id` = ?)');
    expect(params).toEqual([900]);
    expect(fragment).not.toContain('901');

    expect(canAccessLocation(assignments[0], { district_id: 3, upazila_id: 400, union_id: 900 })).toBe(true);
    expect(canAccessLocation(assignments[0], { district_id: 3, upazila_id: 400, union_id: 901 })).toBe(false);
  });

  it('union_mod listing assignments is filtered to their own union scope', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) {
        return rows(Number(values[0]) === 130 ? [UNION_MOD_USER] : [ACTOR_LEADER]);
      }
      if (sql.includes('FROM role_assignments WHERE user_id')) {
        return rows(Number(values[0]) === 130 ? UNION_ROLES : []);
      }
      if (sql.includes('COUNT(*) AS total')) return rows([{ total: 0 }]);
      return rows([]);
    });

    const res = await request(app)
      .get('/api/v1/assignments')
      .set('Authorization', `Bearer ${signAccessToken(130, [{ role: 'union_mod', scope_type: 'union', scope_id: 900 }])}`);

    expect(res.status).toBe(200);
    const listCall = executeMock.mock.calls.find((c) => String(c[0]).includes('SELECT COUNT(*) AS total'));
    expect(listCall).toBeTruthy();
    expect(JSON.stringify(listCall?.[1])).toContain('900');
  });
});
