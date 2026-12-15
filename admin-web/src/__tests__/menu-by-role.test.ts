import { describe, it, expect } from 'vitest';
import { canPage, type Role } from '@/lib/permissions';

const NAV: { page: Parameters<typeof canPage>[1] }[] = [
  { page: 'dashboard' },
  { page: 'requests' },
  { page: 'users' },
  { page: 'appointments' },
  { page: 'deleteRequests' },
  { page: 'reports' },
  { page: 'broadcasts' },
  { page: 'events' },
  { page: 'notices' },
  { page: 'hospitals' },
  { page: 'auditLogs' },
  { page: 'settings' },
];

function itemsFor(role: Role) {
  return NAV.filter((n) => canPage(role, n.page)).map((n) => n.page);
}

describe('sidebar menu by role', () => {
  it('super_admin sees 12 items', () => {
    expect(itemsFor('super_admin').length).toBe(12);
  });

  it('district_leader sees 10 items (no delete requests / settings)', () => {
    const items = itemsFor('district_leader');
    expect(items.length).toBe(10);
    expect(items).not.toContain('deleteRequests');
    expect(items).not.toContain('settings');
    expect(items).toContain('hospitals');
  });

  it('district_assistant sees 9 items (no appointments)', () => {
    const items = itemsFor('district_assistant');
    expect(items.length).toBe(9);
    expect(items).not.toContain('appointments');
    expect(items).toContain('hospitals');
  });

  it('upazila_mod sees 9 items (no hospitals)', () => {
    const items = itemsFor('upazila_mod');
    expect(items).not.toContain('hospitals');
    expect(items).toContain('appointments');
    expect(items.length).toBe(9);
  });

  it('union_mod sees the minimal 7 items', () => {
    const items = itemsFor('union_mod');
    expect(items).toEqual(['dashboard', 'requests', 'users', 'reports', 'events', 'notices', 'auditLogs']);
  });
});

describe('delete-queue guard', () => {
  it('delete-requests route is reachable only for super_admin', () => {
    const roles: Role[] = ['super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'];
    roles.forEach((r) => {
      expect(canPage(r, 'deleteRequests')).toBe(r === 'super_admin');
    });
  });
});
