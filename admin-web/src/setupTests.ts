import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

configure({ asyncUtilTimeout: 10000 });

const existing = globalThis.localStorage as Storage | undefined;
if (!existing || typeof existing.getItem !== 'function') {
  const map = new Map<string, string>();
  const fallback: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: fallback,
    configurable: true,
    writable: true,
  });
}

// vitest's jsdom environment replaces globalThis.AbortController with jsdom's
// implementation, whose signals fail the brand check of Node's undici Request
// on newer Node versions. fetch is stubbed in these tests anyway, so replace
// Request with a plain holder that accepts any signal and exposes what
// fetchBaseQuery and the test fetch handlers use (url, method, body, headers).
class TestRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly signal: AbortSignal | null;
  private readonly rawBody: unknown;

  constructor(
    input: RequestInfo | URL,
    init?: { method?: string; headers?: Headers; body?: unknown; signal?: AbortSignal }
  ) {
    this.url = typeof input === 'string' ? input : String(input);
    this.method = (init?.method ?? 'GET').toUpperCase();
    this.headers = init?.headers ?? new Headers();
    this.signal = init?.signal ?? null;
    this.rawBody = init?.body;
  }

  get body(): unknown {
    return this.rawBody ?? null;
  }

  clone(): TestRequest {
    return new TestRequest(this.url, {
      method: this.method,
      headers: this.headers,
      body: this.rawBody,
      signal: this.signal ?? undefined,
    });
  }

  async json(): Promise<unknown> {
    return typeof this.rawBody === 'string' ? JSON.parse(this.rawBody) : null;
  }

  async text(): Promise<string> {
    return typeof this.rawBody === 'string' ? this.rawBody : '';
  }
}

globalThis.Request = TestRequest as unknown as typeof Request;
