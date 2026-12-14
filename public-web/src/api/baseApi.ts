import {
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError
} from '@reduxjs/toolkit/query/react';
import { API_BASE_URL } from '@/lib/constants';
import { getAccessToken, getRefreshToken, setAccessToken, clearSession } from '@/lib/auth-store';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  prepareHeaders: (headers) => {
    const token = getAccessToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  }
});

let refreshPromise: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = getRefreshToken();
      if (!refreshToken) return false;
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken })
        });
        if (!res.ok) return false;
        const json = await res.json();
        const accessToken = json?.data?.accessToken;
        if (!accessToken) return false;
        setAccessToken(accessToken);
        const { getSession, setSession } = await import('@/lib/auth-store');
        const s = getSession();
        if (s && json?.data?.refreshToken) setSession({ ...s, refreshToken: json.data.refreshToken });
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  let result = await rawBaseQuery(args, api, extraOptions);
  if (result.data !== undefined) {
    result = { ...result, data: unwrapEnvelope(result.data) };
  }
  if (result.error && result.error.status === 401 && getRefreshToken()) {
    const okRefresh = await tryRefresh();
    if (okRefresh) {
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      clearSession();
    }
  }
  return result;
};

export function transformEnvelope<T>(res: unknown): T {
  return (res as { data: T }).data;
}

function unwrapEnvelope(data: unknown): unknown {
  if (
    data &&
    typeof data === 'object' &&
    'success' in (data as Record<string, unknown>) &&
    'data' in (data as Record<string, unknown>)
  ) {
    return (data as { data: unknown }).data ?? null;
  }
  return data;
}

export function transformListEnvelope<T>(res: unknown): { items: T[] } {
  const d = transformEnvelope<unknown>(res);
  return Array.isArray(d) ? { items: d as T[] } : (d as { items: T[] });
}

export function errMessage(error: unknown): string {
  const e = error as FetchBaseQueryError | undefined;
  if (e && typeof e.status === 'number' && e.data) {
    const data = e.data as { error?: { message?: string } };
    if (data?.error?.message) return data.error.message;
  }
  return 'দুঃখিত, সমস্যা হয়েছে। আবার চেষ্টা করুন।';
}

export function errCode(error: unknown): string | null {
  const e = error as FetchBaseQueryError | undefined;
  if (e && typeof e.status === 'number' && e.data) {
    const data = e.data as { error?: { code?: string } };
    return data?.error?.code ?? null;
  }
  return null;
}

export function toQuery(params: Record<string, unknown>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}
