import { describe, it, expect, beforeEach } from 'vitest';
import {
  setSession,
  getSession,
  clearSession,
  getStoredRefreshToken,
  type AdminSession,
} from '@/lib/auth-store';

const makeSession = (refreshToken = 'rt-1'): AdminSession => ({
  user: { id: 1, name: 'Owner', blood_group: 'O+' },
  accessToken: 'at-1',
  refreshToken,
  roles: [{ id: 1, role: 'super_admin', scope_type: 'country', scope_id: null, status: 'active' }],
});

describe('auth-store persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    clearSession();
  });

  it('stores the refresh token in localStorage on setSession', () => {
    setSession(makeSession());
    expect(getStoredRefreshToken()).toBe('rt-1');
  });

  it('updates the stored refresh token on re-login (rotation)', () => {
    setSession(makeSession('rt-1'));
    setSession(makeSession('rt-2'));
    expect(getStoredRefreshToken()).toBe('rt-2');
    expect(getSession()?.refreshToken).toBe('rt-2');
  });

  it('removes the stored refresh token on clearSession', () => {
    setSession(makeSession());
    clearSession();
    expect(getSession()).toBeNull();
    expect(getStoredRefreshToken()).toBeNull();
  });
});
