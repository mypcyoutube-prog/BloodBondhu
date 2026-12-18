import { describe, it, expect } from 'vitest';
import {
  ROLE_PAGES,

  can,
  canPage,
  highestRole,
  isRole,
  type Role,
  type Page,
  type Action,
} from '@/lib/permissions';

const ALL_PAGES: Page[] = [
  'dashboard',
  'requests',
  'users',
  'appointments',
  'deleteRequests',
  'reports',
  'broadcasts',
  'events',
  'notices',
  'hospitals',
  'auditLogs',
  'settings',
];

const ALL_ROLES: Role[] = ['owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'];

describe('permissions: role × page matrix', () => {
  it('owner has all 11 pages', () => {
    ALL_PAGES.forEach((p) => expect(canPage('owner', p)).toBe(true));
  });

  it('only owner sees deleteRequests and settings', () => {
    ALL_ROLES.filter((r) => r !== 'owner').forEach((r) => {
      expect(canPage(r, 'deleteRequests')).toBe(false);
      expect(canPage(r, 'settings')).toBe(false);
    });
  });

  it('volunteer has no appointments page', () => {
    expect(canPage('volunteer', 'appointments')).toBe(false);
  });

  it('upazila_moderator has no hospitals page', () => {
    expect(canPage('upazila_moderator', 'hospitals')).toBe(false);
  });

  it('union_mod has exactly the 7 minimal pages including notices', () => {
    expect(ROLE_PAGES.union_mod).toEqual(['dashboard', 'requests', 'users', 'reports', 'events', 'notices', 'auditLogs']);
  });

  it('district_moderator has 10 pages including hospitals and notices, excluding deleteRequests/settings', () => {
    expect(canPage('district_moderator', 'hospitals')).toBe(true);
    expect(canPage('district_moderator', 'appointments')).toBe(true);
    expect(canPage('district_moderator', 'notices')).toBe(true);
    expect(canPage('district_moderator', 'deleteRequests')).toBe(false);
    expect(ROLE_PAGES.district_moderator.length).toBe(10);
  });
});

describe('permissions: role × action matrix', () => {
  it('only owner can approve assignments, approve broadcasts, edit settings, purge, delete hospital, export audit csv', () => {
    const superOnly: Action[] = [
      'approveAssignments',
      'approveBroadcast',
      'editSettings',
      'purgeRequest',
      'deleteHospital',
      'exportCsv',
      'viewSettings',
    ];
    superOnly.forEach((a) => {
      expect(can('owner', a)).toBe(true);
      ALL_ROLES.filter((r) => r !== 'owner').forEach((r) => {
        expect(can(r, a), `${r} should not have ${a}`).toBe(false);
      });
    });
  });

  it('volunteer cannot propose assignments', () => {
    expect(can('volunteer', 'proposeAssignment')).toBe(false);
  });

  it('district_moderator and upazila_moderator can propose assignments', () => {
    expect(can('district_moderator', 'proposeAssignment')).toBe(true);
    expect(can('upazila_moderator', 'proposeAssignment')).toBe(true);
  });

  it('union_mod cannot export users csv', () => {
    expect(can('union_mod', 'exportUsersCsv')).toBe(false);
  });

  it('every role can view requests, users, reports, events and hide with reason', () => {
    ALL_ROLES.forEach((r) => {
      expect(can(r, 'viewRequests')).toBe(true);
      expect(can(r, 'viewUsers')).toBe(true);
      expect(can(r, 'viewReports')).toBe(true);
      expect(can(r, 'viewEvents')).toBe(true);
      expect(can(r, 'hideRequest')).toBe(true);
    });
  });

  it('every moderator role can view and manage notices within scope', () => {
    ALL_ROLES.forEach((r) => {
      expect(can(r, 'viewNotices')).toBe(true);
      expect(can(r, 'manageNotices')).toBe(true);
      expect(canPage(r, 'notices')).toBe(true);
    });
  });

  it('union_mod cannot approve or reject notices (authority one level above)', () => {
    expect(can('union_mod', 'approveNotice')).toBe(false);
    const approvers: Role[] = ['owner', 'district_moderator', 'volunteer', 'upazila_moderator'];
    approvers.forEach((r) => {
      expect(can(r, 'approveNotice')).toBe(true);
    });
  });
});

describe('helpers', () => {
  it('highestRole picks the top active role', () => {
    expect(highestRole(['union_mod', 'district_moderator'])).toBe('district_moderator');
    expect(highestRole([])).toBeNull();
  });

  it('isRole narrows unknown strings', () => {
    expect(isRole('owner')).toBe(true);
    expect(isRole('hacker')).toBe(false);
  });
});
