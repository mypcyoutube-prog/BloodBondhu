export type Role =
  | 'owner'
  | 'district_moderator'
  | 'volunteer'
  | 'upazila_moderator'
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
  | 'homeContent'
  | 'notificationLogs'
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
  | 'resetUserPassword'
  | 'manageHomeContent'
  | 'viewNotificationLogs'
  | 'overrideAvailability';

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
  'manageHomeContent',
  'viewNotificationLogs',
  'overrideAvailability',
];

export const ROLE_PAGES: Record<Role, Page[]> = {
  owner: [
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
    'homeContent',
    'notificationLogs',
    'auditLogs',
    'settings',
  ],
  district_moderator: [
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
  volunteer: [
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
  upazila_moderator: [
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
  owner: FULL_ACTIONS,
  district_moderator: [
    'viewRequests',
    'hideRequest',
    'restoreRequest',
    'requestDelete',
    'viewUsers',
    'overrideAvailability',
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
  volunteer: [
    'viewRequests',
    'hideRequest',
    'restoreRequest',
    'requestDelete',
    'viewUsers',
    'overrideAvailability',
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
  upazila_moderator: [
    'viewRequests',
    'hideRequest',
    'restoreRequest',
    'requestDelete',
    'viewUsers',
    'overrideAvailability',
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
    'overrideAvailability',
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
    'owner',
    'district_moderator',
    'volunteer',
    'upazila_moderator',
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
