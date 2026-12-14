export interface AdminRoleRow {
  id: number;
  role: string;
  scope_type: string;
  scope_id: number | null;
  status: string;
  district_bn?: string | null;
  district_en?: string | null;
  upazila_bn?: string | null;
  upazila_en?: string | null;
  union_bn?: string | null;
  union_en?: string | null;
}

export interface AdminUser {
  id: number;
  name: string;
  phone?: string | null;
  blood_group: string;
  district_bn?: string | null;
  district_en?: string | null;
  upazila_bn?: string | null;
  upazila_en?: string | null;
  union_bn?: string | null;
  union_en?: string | null;
  is_verified?: number;
  status?: string;
}

export interface AdminSession {
  user: AdminUser;
  accessToken: string;
  refreshToken: string;
  roles: AdminRoleRow[];
}

let session: AdminSession | null = null;
const listeners = new Set<() => void>();

const REFRESH_TOKEN_KEY = 'bloodbd_admin_rt';

function persistRefreshToken(refreshToken: string): void {
  try {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } catch {
  }
}

export function getStoredRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

function removeStoredRefreshToken(): void {
  try {
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
  }
}

function notify() {
  for (const fn of listeners) fn();
}

export function getSession(): AdminSession | null {
  return session;
}

export function getAccessToken(): string | null {
  return session?.accessToken ?? null;
}

export function getRefreshToken(): string | null {
  return session?.refreshToken ?? null;
}

export function setSession(next: AdminSession): void {
  session = next;
  persistRefreshToken(next.refreshToken);
  notify();
}

export function setAccessToken(accessToken: string): void {
  if (session) {
    session = { ...session, accessToken };
    notify();
  }
}

export function setRoles(roles: AdminRoleRow[]): void {
  if (session) {
    session = { ...session, roles };
    notify();
  }
}

export function clearSession(): void {
  session = null;
  removeStoredRefreshToken();
  notify();
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
