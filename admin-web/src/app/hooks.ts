import { useDispatch, useSelector, useStore } from 'react-redux';
import type { AppDispatch, AppStore, RootState } from './store';
import { getSession, subscribe } from '@/lib/auth-store';
import * as React from 'react';
import { highestRole, can, canPage, type Action, type Page, type Role } from '@/lib/permissions';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();

export function useSession() {
  const [session, setSession] = React.useState(getSession());
  React.useEffect(() => subscribe(() => setSession(getSession())), []);
  return session;
}

export function useRole(): Role | null {
  const session = useSession();
  return highestRole((session?.roles ?? []).filter((r) => r.status === 'active').map((r) => r.role));
}

export function useCan(action: Action): boolean {
  return can(useRole(), action);
}

export function useCanPage(page: Page): boolean {
  return canPage(useRole(), page);
}
