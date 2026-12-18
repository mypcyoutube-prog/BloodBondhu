import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { setSession, clearSession } from '@/lib/auth-store';
import { noticesApi } from '@/api/noticesApi';
import { locationsApi } from '@/api/locationsApi';
import type { AdminRoleRow } from '@/lib/auth-store';
import type { NoticeRow } from '@/api/noticesApi';
import '@/i18n';
import i18n from '@/i18n';

function role(roleName: string): AdminRoleRow {
  return {
    id: 1,
    role: roleName,
    scope_type: 'district',
    scope_id: 1,
    status: 'active',
    district_bn: 'রাজশাহী',
    district_en: 'Rajshahi',
    upazila_bn: null,
    upazila_en: null,
    union_bn: null,
    union_en: null,
  };
}

function notice(overrides: Partial<NoticeRow> = {}): NoticeRow {
  return {
    id: 7,
    title: 'Blood donation camp',
    body: 'Camp at Paba upazila this Friday.',
    type: 'event',
    scope_level: 'district',
    district_id: 1,
    upazila_id: null,
    union_id: null,
    image_url: null,
    is_pinned: 0,
    display_mode: 'none',
    status: 'pending_approval',
    starts_at: '2025-01-10T00:00:00.000Z',
    expires_at: null,
    created_by: 130,
    approved_by: null,
    approved_at: null,
    reject_reason: null,
    deleted_at: null,
    created_at: '2025-01-09T00:00:00.000Z',
    updated_at: '2025-01-09T00:00:00.000Z',
    ...overrides,
  };
}

type FetchHandler = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
let fetchHandler: FetchHandler;
const calls: { url: string; method: string; body: unknown }[] = [];

function toUrl(input: RequestInfo | URL): string {
  return input instanceof Request ? input.url : String(input);
}

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeStore() {
  const store = configureStore({
    reducer: {
      [noticesApi.reducerPath]: noticesApi.reducer,
      [locationsApi.reducerPath]: locationsApi.reducer,
    },
    middleware: (g) => g().concat(noticesApi.middleware, locationsApi.middleware),
  });
  setupListeners(store.dispatch);
  return store;
}

function setListResponse(items: NoticeRow[]) {
  fetchHandler = vi.fn(async (input, init) => {
    const url = toUrl(input);
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    let body = init?.body;
    if (body === undefined && input instanceof Request) {
      try {
        body = await input.clone().json();
      } catch {
        body = undefined;
      }
    }
    calls.push({ url, method, body });
    if (url.includes('/admin/notices') && method === 'GET') {
      return jsonResponse({ items, page: 1, limit: 20, total: items.length });
    }
    if (url.includes('/locations/districts')) {
      return jsonResponse({ items: [{ id: 1, name_bn: 'রাজশাহী', name_en: 'Rajshahi', division: null }] });
    }
    return jsonResponse({ items: [] });
  });
}

async function renderPage() {
  const { NoticesPage } = await import('@/features/notices/NoticesPage');
  return render(
    <Provider store={makeStore()}>
      <MemoryRouter>
        <NoticesPage />
      </MemoryRouter>
    </Provider>
  );
}

beforeEach(() => {
  clearSession();
  calls.length = 0;
  i18n.changeLanguage('en');
  vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => fetchHandler(input, init)));
});

afterEach(() => {
  cleanup();
  clearSession();
  vi.unstubAllGlobals();
});

describe('NoticesPage permissions', () => {
  it('union_mod sees manage actions but no approve/reject on pending notices', async () => {
    setSession({
      user: { id: 130, name: 'Union Mod', blood_group: 'O+', is_verified: 1 },
      accessToken: 'a',
      refreshToken: 'r',
      roles: [role('union_mod')],
    });
    setListResponse([notice()]);
    await renderPage();
    await waitFor(() => expect(screen.getByText('Blood donation camp')).toBeInTheDocument());
    expect(screen.getByText('New notice')).toBeInTheDocument();
    expect(screen.queryByText('Approve')).not.toBeInTheDocument();
    expect(screen.queryByText('Reject')).not.toBeInTheDocument();
    expect(screen.getByTitle('Delete')).toBeInTheDocument();
  });

  it('district_moderator sees approve/reject on pending notices', async () => {
    setSession({
      user: { id: 100, name: 'Leader', blood_group: 'O+', is_verified: 1 },
      accessToken: 'a',
      refreshToken: 'r',
      roles: [role('district_moderator')],
    });
    setListResponse([notice()]);
    await renderPage();
    await waitFor(() => expect(screen.getByText('Blood donation camp')).toBeInTheDocument());
    expect(screen.getByText('Approve')).toBeInTheDocument();
    expect(screen.getByText('Reject')).toBeInTheDocument();
  });
});

describe('NoticesPage composer validation', () => {
  beforeEach(() => {
    setSession({
      user: { id: 100, name: 'Leader', blood_group: 'O+', is_verified: 1 },
      accessToken: 'a',
      refreshToken: 'r',
      roles: [role('district_moderator')],
    });
    setListResponse([]);
  });

  async function openComposer() {
    await renderPage();
    fireEvent.click(screen.getByText('New notice'));
    await screen.findByText('Preview as it will appear');
  }

  function selectWithOption(value: string): HTMLSelectElement {
    const select = screen
      .getAllByRole('combobox')
      .find((el) => Array.from((el as HTMLSelectElement).options).some((o) => o.value === value));
    expect(select).toBeTruthy();
    return select as HTMLSelectElement;
  }

  it('disables publish while title, body or scope are missing', async () => {
    await openComposer();
    const draftButton = screen.getByText('Save draft');
    const publishButton = screen.getByText('Publish');
    expect(draftButton).toBeDisabled();
    expect(publishButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Rainy day blood drive' } });
    fireEvent.change(screen.getByLabelText('Body'), { target: { value: 'Donate at the district office.' } });
    expect(publishButton).toBeDisabled();

    fireEvent.change(selectWithOption('national'), { target: { value: 'district' } });
    fireEvent.change(selectWithOption('1'), { target: { value: '1' } });
    await waitFor(() => expect(publishButton).toBeEnabled());
  });

  it('shows character counters for title and body', async () => {
    await openComposer();
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Rainy day blood drive' } });
    fireEvent.change(screen.getByLabelText('Body'), { target: { value: 'Donate today.' } });
    expect(screen.getByText((c) => c.includes('21/120'))).toBeInTheDocument();
    expect(screen.getByText((c) => c.includes('13/2000'))).toBeInTheDocument();
  });
});

describe('NoticesPage delete with reason', () => {
  it('sends the typed reason in the DELETE body', async () => {
    setSession({
      user: { id: 100, name: 'Leader', blood_group: 'O+', is_verified: 1 },
      accessToken: 'a',
      refreshToken: 'r',
      roles: [role('district_moderator')],
    });
    setListResponse([notice({ status: 'published', is_pinned: 0 })]);
    await renderPage();
    await waitFor(() => expect(screen.getByText('Blood donation camp')).toBeInTheDocument());
    fireEvent.click(screen.getByTitle('Delete'));
    await screen.findByText('Delete notice');
    fireEvent.change(screen.getByPlaceholderText('reason'), { target: { value: 'Duplicate of notice 6' } });
    fireEvent.click(screen.getAllByText('Delete').pop()!);
    await waitFor(() => {
      const del = calls.find((c) => c.method === 'DELETE');
      expect(del).toBeTruthy();
      expect(del!.body).toEqual({ reason: 'Duplicate of notice 6' });
    });
  });
});
