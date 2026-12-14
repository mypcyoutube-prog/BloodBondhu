import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('web session persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it('restores the session after a page refresh', async () => {
    let store = await import('@/lib/auth-store');
    store.setSession({
      user: { id: 1, name: 'Rahim', blood_group: 'O+' },
      accessToken: 'access-1',
      refreshToken: 'refresh-1'
    });
    expect(localStorage.getItem('web-session')).toContain('refresh-1');

    store = await import('@/lib/auth-store');
    expect(store.getSession()?.refreshToken).toBe('refresh-1');
    expect(store.getSession()?.user.name).toBe('Rahim');
    expect(store.getAccessToken()).toBe('access-1');
  });

  it('clears the stored session on logout', async () => {
    let store = await import('@/lib/auth-store');
    store.setSession({
      user: { id: 1, name: 'Rahim', blood_group: 'O+' },
      accessToken: 'access-1',
      refreshToken: 'refresh-1'
    });
    store.clearSession();
    expect(localStorage.getItem('web-session')).toBeNull();
    expect(store.getSession()).toBeNull();

    store = await import('@/lib/auth-store');
    expect(store.getSession()).toBeNull();
  });
});
