export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:3000/api/v1';

export const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined) ?? '';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;

export const REQUEST_STATUSES = [
  'active',
  'hidden',
  'delete_requested',
  'deleted',
  'fulfilled',
  'closed',
] as const;

export const ASSIGNMENT_STATUSES = ['pending', 'active', 'rejected', 'removed'] as const;

export const EVENT_STATUSES = ['pending', 'approved', 'rejected'] as const;

export const HOSPITAL_TYPES = ['hospital', 'blood_bank', 'diagnostic'] as const;

export const REPORT_STATUSES = ['pending', 'reviewed', 'dismissed'] as const;

export const REPORT_TARGET_LABELS: Record<string, string> = {
  blood_request: 'bloodRequest',
  user: 'user',
  hospital: 'hospital',
  event: 'event',
};

export const REVIEW_ACTIONS = ['dismiss', 'hide_request', 'suspend_user', 'escalate'] as const;

export const PAGE_SIZES = [10, 20, 50] as const;

export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const IDLE_WARNING_MS = 5 * 60 * 1000;
