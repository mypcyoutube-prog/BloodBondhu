import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { PermissionGate } from '@/components/PermissionGate';
import { setSession, clearSession } from '@/lib/auth-store';
import { requestsApi } from '@/api/requestsApi';
import type { AdminRoleRow } from '@/lib/auth-store';

function role(role: string, status = 'active'): AdminRoleRow {
  return {
    id: 1,
    role,
    scope_type: 'district',
    scope_id: 1,
    status,
    district_bn: 'রাজশাহী',
    district_en: 'Rajshahi',
    upazila_bn: null,
    upazila_en: null,
    union_bn: null,
    union_en: null,
  };
}

function makeStore() {
  const store = configureStore({
    reducer: { [requestsApi.reducerPath]: requestsApi.reducer },
    middleware: (g) => g().concat(requestsApi.middleware),
  });
  setupListeners(store.dispatch);
  return store;
}

function renderGate(action: string) {
  return render(
    <Provider store={makeStore()}>
      <PermissionGate can={action as never}>
        <span data-testid="allowed">yes</span>
      </PermissionGate>
      <span data-testid="fallback">no</span>
    </Provider>
  );
}

beforeEach(() => {
  clearSession();
});

afterEach(() => {
  cleanup();
  clearSession();
});

describe('PermissionGate', () => {
  it('renders children when the active role has the action', () => {
    setSession({
      user: { id: 1, name: 'Test', blood_group: 'O+', is_verified: 1 },
      accessToken: 'a',
      refreshToken: 'r',
      roles: [role('super_admin')],
    });
    renderGate('approveAssignments');
    expect(screen.getByTestId('allowed')).toBeInTheDocument();
  });

  it('hides children when the role lacks the action', () => {
    setSession({
      user: { id: 1, name: 'Test', blood_group: 'O+', is_verified: 0 },
      accessToken: 'a',
      refreshToken: 'r',
      roles: [role('union_mod')],
    });
    renderGate('approveAssignments');
    expect(screen.queryByTestId('allowed')).not.toBeInTheDocument();
  });

  it('ignores pending roles', () => {
    setSession({
      user: { id: 1, name: 'Test', blood_group: 'O+', is_verified: 0 },
      accessToken: 'a',
      refreshToken: 'r',
      roles: [role('super_admin', 'pending')],
    });
    renderGate('approveAssignments');
    expect(screen.queryByTestId('allowed')).not.toBeInTheDocument();
  });

  it('renders nothing when logged out', () => {
    renderGate('viewRequests');
    expect(screen.queryByTestId('allowed')).not.toBeInTheDocument();
  });
});
