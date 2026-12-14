import type { AdminRoleRow } from './roles';

export interface WebUser {
  id: number;
  name: string;
  blood_group: string;
  district_bn?: string | null;
  upazila_bn?: string | null;
  union_bn?: string | null;
}

export interface WebSession {
  user: WebUser;
  accessToken: string;
  refreshToken: string;
  registrationToken?: string;
}

const STORAGE_KEY = 'web-session';

function loadSession(): WebSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as WebSession) : null;
  } catch {
    return null;
  }
}

function persistSession(): void {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}

let session: WebSession | null = loadSession();
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

export function getSession(): WebSession | null {
  return session;
}

export function getAccessToken(): string | null {
  return session?.accessToken ?? null;
}

export function getRefreshToken(): string | null {
  return session?.refreshToken ?? null;
}

export function setSession(next: WebSession): void {
  session = next;
  persistSession();
  notify();
}

export function setAccessToken(accessToken: string): void {
  if (session) {
    session = { ...session, accessToken };
    persistSession();
    notify();
  }
}

export function setRegistrationToken(registrationToken: string): void {
  if (session) {
    session = { ...session, registrationToken };
    persistSession();
    notify();
  }
}

export function clearSession(): void {
  session = null;
  persistSession();
  notify();
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export type { AdminRoleRow };
