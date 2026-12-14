import type { ReactNode } from 'react';
import { useCan } from '@/app/hooks';
import type { Action } from '@/lib/permissions';

export function PermissionGate({
  can: action,
  children,
  fallback = null,
}: {
  can: Action;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const allowed = useCan(action);
  return <>{allowed ? children : fallback}</>;
}
