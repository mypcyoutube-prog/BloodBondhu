import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { store } from './app/store';
import { router } from './app/router';
import { API_BASE_URL } from '@/lib/constants';
import {
  getSession,
  getStoredRefreshToken,
  setSession,
  clearSession,
} from '@/lib/auth-store';
import './i18n';
import './index.css';

async function restoreSession(): Promise<void> {
  if (getSession()) return;
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearSession();
      return;
    }
    const json = await res.json();
    const data = json?.data;
    if (data?.accessToken && data?.user) {
      setSession({
        user: data.user,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken ?? refreshToken,
        roles: data.roles ?? [],
      });
    } else {
      clearSession();
    }
  } catch {
    return;
  }
}

restoreSession().finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>
    </React.StrictMode>
  );
});
