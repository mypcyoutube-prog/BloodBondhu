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

const UNION_MOD_USER = { id: 130, phone: '+8801733333333', name: 'Union Mod', status: 'active', deleted_at: null };
const NORMAL_USER = { id: 300, phone: '+8801755555555', name: 'Normal User', status: 'active', deleted_at: null };

const UNION_ROLES: RoleSnapshot[] = [{ role: 'union_mod', scope_type: 'union', scope_id: 900 }];

const DONOR = {
  id: 200,
  name: 'Rahim Karim',
  blood_group: 'O+',
  is_verified: 1,
  gender: 'male',
  photo_url: null,
  last_donation_date: '2024-01-01',
  last_active_at: new Date(),
  union_bn: 'ইউনিয়ন', union_en: 'Union A',
  upazila_bn: 'উপজেলা', upazila_en: 'Upazila A',
  district_bn: 'জেলা', district_en: 'District A',
  badge_count: 2,
  phone: '+8801722222222'
};

function rows(result: unknown[]) {
  return [result, []] as unknown;
}

// mysql2 returns [ResultSetHeader, fields] for INSERT/UPDATE, not [rowsArray, fields].
function header(result: Record<string, unknown>) {
  return [result, []] as unknown;
}

beforeEach(() => {
  executeMock.mockReset();
  clearAssignmentCache();
});

function baseMock() {
  executeMock.mockImplementation((sql, values) => {
    if (sql.includes('FROM users WHERE id = ? LIMIT 1')) {
      const id = Number(values[0]);
      if (id === 130) return rows([UNION_MOD_USER]);
      if (id === 300) return rows([NORMAL_USER]);
      return rows([]);
    }
    if (sql.includes('FROM role_assignments WHERE user_id')) {
      return rows(Number(values[0]) === 130 ? UNION_ROLES : []);
    }
    return rows([]);
  });
}

describe('profile', () => {
  it('rejects a profile update where upazila does not belong to the district (422)', async () => {
    const app = buildApp();
    baseMock();
    executeMock.mockImplementation((sql) => {
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) return rows([NORMAL_USER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) return rows([]);
      if (sql.includes('SELECT id FROM upazilas WHERE id = ? AND district_id = ?')) return rows([]);
      return rows([]);
    });

    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`)
      .send({ district_id: 3, upazila_id: 999 });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('invalid_location');
  });

  it('public card shortens the name and leaks no phone', async () => {
    const app = buildApp();
    baseMock();
    executeMock.mockImplementation((sql) => {
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) return rows([NORMAL_USER]);
      if (sql.includes('LEFT JOIN unions un ON un.id = u.union_id')) return rows([DONOR]);
      return rows([]);
    });

    const res = await request(app)
      .get('/api/v1/users/200/public')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`);

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Rahim K.');
    expect(JSON.stringify(res.body)).not.toContain('+8801722222222');
  });
});

describe('donor search', () => {
  function searchMock(firstCount: number, secondCount: number) {
    let countCalls = 0;
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) {
        const id = Number(values[0]);
        if (id === 300) return rows([NORMAL_USER]);
        return rows([]);
      }
      if (sql.includes('FROM role_assignments WHERE user_id')) return rows([]);
      if (sql.includes('SELECT COUNT(*) AS total FROM users u')) {
        countCalls += 1;
        return rows([{ total: countCalls === 1 ? firstCount : secondCount }]);
      }
      if (sql.includes('LEFT JOIN unions un ON un.id = u.union_id')) return rows([DONOR]);
      return rows([]);
    });
    return () => countCalls;
  }

  it('returns only available, consenting, eligible donors and no phone numbers', async () => {
    const app = buildApp();
    searchMock(1, 1);

    const res = await request(app)
      .get('/api/v1/donors')
      .query({ blood_group: 'O+', district_id: 3, union_id: 900 })
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(JSON.stringify(res.body)).not.toContain('+8801722222222');

    const searchSql = executeMock.mock.calls
      .map((c) => String(c[0]))
      .filter((s) => s.includes('SELECT COUNT(*) AS total FROM users u'));
    expect(searchSql.length).toBeGreaterThanOrEqual(1);
    for (const s of searchSql) {
      expect(s).toContain('u.status =');
      expect(s).toContain('u.consent_donor_listing = 1');
      expect(s).toContain('u.is_available = 1');
      expect(s).toContain('last_donation_date IS NULL OR u.last_donation_date <= DATE_SUB');
      expect(s).toContain('u.id <> ?');
    }
  });

  it('auto-widens from union to upazila when the union has fewer than 5 donors and reports meta', async () => {
    const app = buildApp();
    const countCalls = searchMock(2, 7);

    const res = await request(app)
      .get('/api/v1/donors')
      .query({ blood_group: 'O+', district_id: 3, upazila_id: 400, union_id: 900, widen: 1 })
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`);

    expect(res.status).toBe(200);
    expect(res.body.data.meta).toEqual({
      searched_level: 'upazila',
      widened: true,
      total: 7,
      page: 1,
      limit: 20
    });
    expect(countCalls()).toBe(2);
  });

  it('applies district-sadar and upazila-sadar filters', async () => {
    const app = buildApp();
    searchMock(1, 1);

    const resDistrict = await request(app)
      .get('/api/v1/donors')
      .query({ blood_group: 'O+', district_id: 3, sadar: 'district' })
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`);
    expect(resDistrict.status).toBe(200);
    const sqlDistrict = String(executeMock.mock.calls[executeMock.mock.calls.length - 1][0]);

    const resUpazila = await request(app)
      .get('/api/v1/donors')
      .query({ blood_group: 'O+', district_id: 3, upazila_id: 400, sadar: 'upazila' })
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`);
    expect(resUpazila.status).toBe(200);
    const sqlUpazila = String(executeMock.mock.calls[executeMock.mock.calls.length - 1][0]);

    expect(sqlDistrict).toContain('is_district_sadar = 1');
    expect(sqlUpazila).toContain('is_pourashava = 1');
  });
});

describe('admin users', () => {
  it('union_mod list is scope-filtered to their own union', async () => {
    const app = buildApp();
    baseMock();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) return rows([UNION_MOD_USER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) {
        return rows(Number(values[0]) === 130 ? UNION_ROLES : []);
      }
      if (sql.includes('SELECT COUNT(*) AS total FROM users u')) return rows([{ total: 0 }]);
      if (sql.includes('LEFT JOIN districts d ON d.id = u.district_id')) return rows([]);
      return rows([]);
    });

    const res = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${signAccessToken(130, UNION_ROLES)}`);

    expect(res.status).toBe(200);
    const listSql = executeMock.mock.calls
      .map((c) => String(c[0]))
      .find((s) => s.includes('SELECT COUNT(*) AS total FROM users u'));
    expect(listSql).toBeTruthy();
    const call = executeMock.mock.calls.find((c) => String(c[0]).includes('SELECT COUNT(*) AS total FROM users u'));
    expect(JSON.stringify(call?.[1])).toContain('900');
  });

  it('union_mod cannot open the detail of a user outside their union (403 OUT_OF_SCOPE)', async () => {
    const app = buildApp();
    baseMock();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) {
        const id = Number(values[0]);
        if (id === 130) return rows([UNION_MOD_USER]);
        return rows([]);
      }
      if (sql.includes('FROM role_assignments WHERE user_id')) {
        return rows(Number(values[0]) === 130 ? UNION_ROLES : []);
      }
      if (sql.includes('LEFT JOIN districts d ON d.id = u.district_id')) {
        return rows([
          { id: 456, name: 'Outsider', phone: '+8801799999999', status: 'active', district_id: 3, upazila_id: 400, union_id: 901 }
        ]);
      }
      return rows([]);
    });

    const res = await request(app)
      .get('/api/v1/admin/users/456')
      .set('Authorization', `Bearer ${signAccessToken(130, UNION_ROLES)}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('OUT_OF_SCOPE');
  });
});

describe('contact reveal', () => {
  function revealMock(revealsToday: number) {
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) {
        const id = Number(values[0]);
        if (id === 300) return rows([NORMAL_USER]);
        return rows([]);
      }
      if (sql.includes('FROM role_assignments WHERE user_id')) return rows([]);
      if (sql.includes('SELECT id, phone, district_id, upazila_id, union_id, status, consent_contact')) {
        return rows([
          { id: 200, phone: '+8801722222222', district_id: 3, upazila_id: 400, union_id: 900, status: 'active', consent_contact: 1 }
        ]);
      }
      if (sql.includes('FROM contact_reveals WHERE caller_id') || sql.includes('FROM contact_reveals WHERE visitor_key'))
        return rows([{ c: revealsToday }]);
      return rows([]);
    });
  }

  it('logs the reveal and returns the phone under the daily cap', async () => {
    const app = buildApp();
    revealMock(0);

    const res = await request(app)
      .post('/api/v1/donors/200/contact-request')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`);

    expect(res.status).toBe(200);
    expect(res.body.data.phone).toBe('+8801722222222');
    expect(res.body.data.logged).toBe(true);
    const insert = executeMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO contact_reveals'));
    expect(insert).toBeTruthy();
    expect(insert?.[1].slice(0, 2)).toEqual([300, 200]);
    expect(insert?.[1][2]).toMatch(/^[0-9a-f]{64}$/);
  });

  it('reveals the phone to guests with the daily cap keyed on the visitor', async () => {
    const app = buildApp();
    revealMock(0);

    const res = await request(app)
      .post('/api/v1/donors/200/contact-request');

    expect(res.status).toBe(200);
    expect(res.body.data.phone).toBe('+8801722222222');
    const insert = executeMock.mock.calls.find((c) => String(c[0]).includes('INSERT INTO contact_reveals'));
    expect(insert?.[1].slice(0, 2)).toEqual([null, 200]);
    expect(insert?.[1][2]).toMatch(/^[0-9a-f]{64}$/);
    const count = executeMock.mock.calls.find((c) => String(c[0]).includes('FROM contact_reveals WHERE visitor_key'));
    expect(count).toBeTruthy();
  });

  it('blocks guest reveals over the daily limit (429)', async () => {
    const app = buildApp();
    revealMock(20);

    const res = await request(app)
      .post('/api/v1/donors/200/contact-request');

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('reveal_limit_reached');
  });

  it('blocks reveals over the daily limit (429)', async () => {
    const app = buildApp();
    revealMock(20);

    const res = await request(app)
      .post('/api/v1/donors/200/contact-request')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`);

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('reveal_limit_reached');
  });

  it('respects donor contact opt-out for normal users (403)', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) {
        const id = Number(values[0]);
        if (id === 300) return rows([NORMAL_USER]);
        return rows([]);
      }
      if (sql.includes('FROM role_assignments WHERE user_id')) return rows([]);
      if (sql.includes('SELECT id, phone, district_id, upazila_id, union_id, status, consent_contact')) {
        return rows([
          { id: 200, phone: '+8801722222222', district_id: 3, upazila_id: 400, union_id: 900, status: 'active', consent_contact: 0 }
        ]);
      }
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/donors/200/contact-request')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('contact_not_allowed');
  });
});

describe('donations', () => {
  it('records a donation, updates last_donation_date and grants new badges', async () => {
    const app = buildApp();
    executeMock.mockImplementation((sql, values) => {
      if (sql.includes('FROM users WHERE id = ? LIMIT 1')) return rows([NORMAL_USER]);
      if (sql.includes('FROM role_assignments WHERE user_id')) return rows([]);
      if (sql.includes('SELECT id FROM blood_requests WHERE id = ? LIMIT 1')) {
        return rows([{ id: 10 }]);
      }
      if (sql.includes('INSERT INTO donations')) {
        return header({ insertId: 77 });
      }
      if (sql.includes('UPDATE users SET last_donation_date')) return rows([]);
      if (sql.includes('SELECT COUNT(*) AS c FROM donations WHERE donor_id')) return rows([{ c: 5 }]);
      if (sql.includes('LEFT JOIN user_badges ub ON ub.badge_id = b.id')) {
        return rows([{ id: 2, title_bn: '৫ বার রক্তদাতা', title_en: '5-time donor' }]);
      }
      if (sql.includes('INSERT IGNORE INTO user_badges')) return rows([]);
      if (sql.includes('INSERT INTO audit_logs')) return rows([]);
      return rows([]);
    });

    const res = await request(app)
      .post('/api/v1/donations')
      .set('Authorization', `Bearer ${signAccessToken(300, [])}`)
      .send({ donated_at: '2025-01-10', request_id: 10 });

    expect(res.status).toBe(201);
    expect(res.body.data.id).toBe(77);
    expect(res.body.data.new_badges).toHaveLength(1);
    expect(res.body.data.new_badges[0].title_bn).toBe('৫ বার রক্তদাতা');
  });
});
