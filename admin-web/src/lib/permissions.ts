export type Role =
  | 'super_admin'
  | 'district_leader'
  | 'district_assistant'
  | 'upazila_mod'
  | 'union_mod';

export type Page =
  | 'dashboard'
  | 'requests'
  | 'users'
  | 'appointments'
  | 'deleteRequests'
  | 'reports'
  | 'broadcasts'
  | 'events'
  | 'notices'
  | 'hospitals'
  | 'auditLogs'
  | 'settings';

export type Action =
  | 'viewRequests'
  | 'hideRequest'
  | 'restoreRequest'
  | 'requestDelete'
  | 'purgeRequest'
  | 'viewUsers'
  | 'verifyUser'
  | 'suspendUser'
  | 'exportUsersCsv'
  | 'viewAppointments'
  | 'proposeAssignment'
  | 'approveAssignments'
  | 'viewAllTeams'
  | 'viewReports'
  | 'reviewReports'
  | 'viewBroadcasts'
  | 'createBroadcast'
  | 'approveBroadcast'
  | 'viewEvents'
  | 'createEvent'
  | 'approveEvent'
  | 'viewNotices'
  | 'manageNotices'
  | 'approveNotice'
  | 'viewHospitals'
  | 'manageHospitals'
  | 'deleteHospital'
  | 'viewAuditLogs'
  | 'exportCsv'
  | 'viewSettings'
  | 'editSettings'
  | 'resetUserPassword';

const FULL_ACTIONS: Action[] = [
  'viewRequests',
  'hideRequest',
  'restoreRequest',
  'requestDelete',
  'purgeRequest',
  'viewUsers',
  'verifyUser',
  'suspendUser',
  'resetUserPassword',
  'exportUsersCsv',
  'viewAppointments',
  'proposeAssignment',
  'approveAssignments',
  'viewAllTeams',
  'viewReports',
  'reviewReports',
  'viewBroadcasts',
  'createBroadcast',
  'approveBroadcast',
  'viewEvents',
  'createEvent',
  'approveEvent',
  'viewNotices',
  'manageNotices',
  'approveNotice',
  'viewHospitals',
  'manageHospitals',
  'deleteHospital',
  'viewAuditLogs',
  'exportCsv',
  'viewSettings',
  'editSettings',
];

export const ROLE_PAGES: Record<Role, Page[]> = {
  super_admin: [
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
  ],
  district_leader: [
    'dashboard',
    'requests',
    'users',
    'appointments',
    'reports',
    'broadcasts',
    'events',
    'notices',
    'hospitals',
    'auditLogs',
  ],
  district_assistant: [
    'dashboard',
    'requests',
    'users',
    'reports',
    'broadcasts',
    'events',
    'notices',
    'hospitals',
    'auditLogs',
  ],
  upazila_mod: [
    'dashboard',
    'requests',
    'users',
    'appointments',
    'reports',
    'broadcasts',
    'events',
    'notices',
    'auditLogs',
  ],
  union_mod: [
    'dashboard',
    'requests',
    'users',
    'reports',
    'events',
    'notices',
    'auditLogs',
  ],
};

export const ROLE_ACTIONS: Record<Role, Action[]> = {
  super_admin: FULL_ACTIONS,
  district_leader: [
    'viewRequests',
    'hideRequest',
    'restoreRequest',
    'requestDelete',
    'viewUsers',
    'verifyUser',
    'suspendUser',
    'exportUsersCsv',
    'viewAppointments',
    'proposeAssignment',
    'viewAllTeams',
    'viewReports',
    'reviewReports',
    'viewBroadcasts',
    'createBroadcast',
    'viewEvents',
    'createEvent',
    'approveEvent',
    'viewNotices',
    'manageNotices',
    'approveNotice',
    'viewHospitals',
    'manageHospitals',
    'viewAuditLogs',
  ],
  district_assistant: [
    'viewRequests',
    'hideRequest',
    'restoreRequest',
    'requestDelete',
    'viewUsers',
    'verifyUser',
    'suspendUser',
    'exportUsersCsv',
    'viewAppointments',
    'viewAllTeams',
    'viewReports',
    'reviewReports',
    'viewBroadcasts',
    'createBroadcast',
    'viewEvents',
    'createEvent',
    'approveEvent',
    'viewNotices',
    'manageNotices',
    'approveNotice',
    'viewHospitals',
    'manageHospitals',
    'viewAuditLogs',
  ],
  upazila_mod: [
    'viewRequests',
    'hideRequest',
    'restoreRequest',
    'requestDelete',
    'viewUsers',
    'verifyUser',
    'suspendUser',
    'viewAppointments',
    'proposeAssignment',
    'viewReports',
    'reviewReports',
    'viewBroadcasts',
    'createBroadcast',
    'viewEvents',
    'createEvent',
    'approveEvent',
    'viewNotices',
    'manageNotices',
    'approveNotice',
    'viewAuditLogs',
  ],
  union_mod: [
    'viewRequests',
    'hideRequest',
    'restoreRequest',
    'requestDelete',
    'viewUsers',
    'verifyUser',
    'suspendUser',
    'viewReports',
    'viewBroadcasts',
    'createBroadcast',
    'viewEvents',
    'createEvent',
    'viewNotices',
    'manageNotices',
    'viewAuditLogs',
  ],
};

export function isRole(value?: string | null): value is Role {
  return !!value && value in ROLE_PAGES;
}

export function highestRole(roles: string[]): Role | null {
  const order: Role[] = [
    'super_admin',
    'district_leader',
    'district_assistant',
    'upazila_mod',
    'union_mod',
  ];
  for (const r of order) {
    if (roles.includes(r)) return r;
  }
  return null;
}

export function canPage(role: Role | null, page: Page): boolean {
  if (!role) return false;
  return ROLE_PAGES[role].includes(page);
}

export function can(role: Role | null, action: Action): boolean {
  if (!role) return false;
  return ROLE_ACTIONS[role].includes(action);
}

export function roleTitleKey(role: string): string {
  return `role.${role}`;
}
