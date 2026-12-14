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

let session: WebSession | null = null;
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
  notify();
}

export function setAccessToken(accessToken: string): void {
  if (session) {
    session = { ...session, accessToken };
    notify();
  }
}

export function setRegistrationToken(registrationToken: string): void {
  if (session) {
    session = { ...session, registrationToken };
    notify();
  }
}

export function clearSession(): void {
  session = null;
  notify();
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export type { AdminRoleRow };
