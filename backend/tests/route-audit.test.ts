import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/config/db', () => ({
  pool: { execute: vi.fn(), query: vi.fn() },
  testConnection: vi.fn()
}));

vi.mock('../src/config/firebase', () => ({
  verifyFirebaseIdToken: vi.fn()
}));

import { buildApp } from '../src/app';
import { authenticate, optionalAuth } from '../src/middleware/auth';
import { requireSuperAdmin } from '../src/modules/roles/scope.middleware';

interface RouteInfo {
  method: string;
  path: string;
  fns: Array<unknown>;
}

interface LayerLike {
  name?: string;
  regexp?: { source: string };
  route?: { path: string; stack: Array<{ handle: unknown }>; methods?: Record<string, boolean> };
  handle?: unknown & { stack?: unknown[] };
}

function mountPrefix(layer: LayerLike): string {
  const src = layer.regexp?.source ?? '';
  return src
    .replace(/\\\//g, '/')
    .replace(/^\^/, '')
    .replace(/\?\(\?=.*$/, '');
}

function collectRoutes(app: { _router?: { stack: unknown[] } }): RouteInfo[] {
  const routes: RouteInfo[] = [];

  const walk = (stack: LayerLike[], prefix: string): void => {
    const routerLevel = stack.filter((l) => !l.route && typeof l.handle === 'function').map((l) => l.handle);

    for (const layer of stack) {
      if (layer.route) {
        const full = (prefix + layer.route.path).replace(/\/{2,}/g, '/');
        const fns = [...routerLevel, ...layer.route.stack.map((l) => l.handle)];
        for (const method of Object.keys(layer.route.methods ?? {})) {
          routes.push({ method: method.toUpperCase(), path: full, fns });
        }
      } else if (layer.name === 'router' && layer.handle?.stack) {
        walk(layer.handle.stack as LayerLike[], prefix + mountPrefix(layer));
      }
    }
  };

  walk((app._router?.stack ?? []) as LayerLike[], '/');
  return routes;
}

const PUBLIC_PREFIXES = ['/api/v1/health', '/api/v1/auth/', '/api/v1/locations/', '/api/v1/public/'];
const AUTH_PUBLIC_PATHS = new Set([
  '/api/v1/auth/verify-token',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
  '/api/v1/auth/admin-login',
  '/api/v1/auth/login',
  '/api/v1/auth/otp-request',
  '/api/v1/auth/otp-verify',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
  '/api/v1/auth/login/verify-2fa',
  '/api/v1/auth/dev-login'
]);

describe('route audit: every guarded route passes through authenticate', () => {
  const routes = collectRoutes(buildApp() as unknown as { _router?: { stack: unknown[] } });

  it('discovers a meaningful number of routes', () => {
    expect(routes.length).toBeGreaterThan(40);
  });

  it('every non-public route runs authenticate or optionalAuth', () => {
    const violations = routes.filter((r) => {
      if (PUBLIC_PREFIXES.some((p) => r.path === p || r.path.startsWith(p))) return false;
      return !r.fns.includes(authenticate) && !r.fns.includes(optionalAuth);
    });
    expect(violations).toEqual([]);
  });

  it('auth routes outside the public set require authenticate', () => {
    const violations = routes.filter(
      (r) => r.path.startsWith('/api/v1/auth') && !AUTH_PUBLIC_PATHS.has(r.path) && !r.fns.includes(authenticate)
    );
    expect(violations).toEqual([]);
  });

  it('admin routes run authenticate plus authorization middleware', () => {
    const violations = routes.filter((r) => {
      if (!r.path.startsWith('/api/v1/admin')) return false;
      if (!r.fns.includes(authenticate)) return true;
      return !r.fns.includes(requireSuperAdmin) && r.fns.length < 3;
    });
    expect(violations).toEqual([]);
  });

  it('public volunteer endpoint never exposes authenticated data', () => {
    const volunteer = routes.find((r) => r.path === '/api/v1/public/volunteer');
    expect(volunteer).toBeDefined();
    expect(volunteer?.fns.includes(authenticate)).toBe(false);
  });
});
