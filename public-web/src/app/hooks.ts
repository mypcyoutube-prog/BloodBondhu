import { useDispatch, useSelector, useStore } from 'react-redux';
import type { AppDispatch, AppStore, RootState } from './store';
import { getSession, subscribe } from '@/lib/auth-store';
import * as React from 'react';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();

export function useSession() {
  const [session, setSession] = React.useState(getSession());
  React.useEffect(() => subscribe(() => setSession(getSession())), []);
  return session;
}
