import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { authApi } from '@/api/authApi';
import { getSession, clearSession } from '@/lib/auth-store';
import '@/i18n';

const loginResponse = {
  success: true,
  data: {
    user: { id: 1, name: 'Owner', phone: '+8801700000000', blood_group: 'O+' },
    roles: [{ id: 1, role: 'super_admin', scope_type: 'country', scope_id: null, status: 'active' }],
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
  },
};

const rolesMyResponse = {
  success: true,
  data: [
    {
      id: 1,
      role: 'super_admin',
      scope_type: 'country',
      scope_id: null,
      status: 'active',
      district_bn: null,
      district_en: null,
      upazila_bn: null,
      upazila_en: null,
      union_bn: null,
      union_en: null,
    },
  ],
};

type FetchHandler = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
let fetchHandler: FetchHandler;

function toUrl(input: RequestInfo | URL): string {
  return input instanceof Request ? input.url : String(input);
}

function makeStore() {
  return configureStore({
    reducer: { [authApi.reducerPath]: authApi.reducer },
    middleware: (gDM) => gDM().concat(authApi.middleware),
  });
}

async function renderLogin() {
  const { LoginScreen } = await import('@/features/auth/LoginScreen');
  return render(
    <Provider store={makeStore()}>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginScreen />} />
          <Route path="/" element={<div>dashboard-ok</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

async function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText(/মোবাইল|phone/i), { target: { value: '01700000000' } });
  fireEvent.change(screen.getByLabelText(/পাসওয়ার্ড|password/i), { target: { value: 'secret123' } });
  fireEvent.click(screen.getByRole('button', { name: /লগইন|login/i }));
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('LoginScreen password login flow', () => {
  beforeEach(() => {
    localStorage.clear();
    clearSession();
    fetchHandler = () => Promise.reject(new Error('no fetch handler for this test'));
    vi.stubGlobal('fetch', ((input: RequestInfo | URL, init?: RequestInit) => fetchHandler(input, init)) as typeof fetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('navigates to the dashboard and stores the session after a successful password login', async () => {
    const calls: string[] = [];
    fetchHandler = (input) => {
      const url = toUrl(input);
      calls.push(url);
      if (url.includes('/auth/admin-login')) return Promise.resolve(jsonResponse(loginResponse));
      if (url.includes('/roles/my')) return Promise.resolve(jsonResponse(rolesMyResponse));
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    };

    await renderLogin();
    await fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByText('dashboard-ok')).toBeInTheDocument();
    });
    expect(getSession()?.accessToken).toBe('access-token');
    expect(getSession()?.roles[0]?.role).toBe('super_admin');
    expect(calls.some((u) => u.includes('/roles/my'))).toBe(true);
  });

  it('falls back to the login-response roles when /roles/my fails', async () => {
    fetchHandler = (input) => {
      const url = toUrl(input);
      if (url.includes('/auth/admin-login')) return Promise.resolve(jsonResponse(loginResponse));
      return Promise.reject(new TypeError('network down'));
    };

    await renderLogin();
    await fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByText('dashboard-ok')).toBeInTheDocument();
    });
    expect(getSession()?.accessToken).toBe('access-token');
  });

  it('shows the no-access error when the login response has no tokens', async () => {
    fetchHandler = (input) => {
      const url = toUrl(input);
      if (url.includes('/auth/admin-login')) {
        return Promise.resolve(
          jsonResponse({ success: true, data: { user: { id: 1, name: 'Owner', blood_group: 'O+' } } })
        );
      }
      return Promise.reject(new Error(`unexpected fetch: ${url}`));
    };

    await renderLogin();
    await fillAndSubmit();

    await waitFor(() => {
      expect(screen.getByText('অ্যাডমিন প্রবেশাধিকার নেই')).toBeInTheDocument();
    });
    expect(screen.queryByText('dashboard-ok')).not.toBeInTheDocument();
  });
});
