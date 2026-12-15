import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { NoticesPage } from '@/pages/NoticesPage';

vi.mock('@/api/publicApi', () => ({
  useDistrictsQuery: vi.fn(() => ({
    data: { items: [{ id: 5, name_bn: 'রাজশাহী', name_en: 'Rajshahi' }] }
  })),
  useNoticesQuery: vi.fn()
}));

import { useDistrictsQuery, useNoticesQuery } from '@/api/publicApi';

const mocks = vi.mocked({ useDistrictsQuery, useNoticesQuery });

const notice = {
  id: 1,
  title: 'জাতীয় নোটিশ',
  body: 'রক্তদান কর্মসূচি শুক্রবার অনুষ্ঠিত হবে।',
  type: 'general' as const,
  scope_level: 'national' as const,
  district_id: null,
  image_url: null,
  is_pinned: 0,
  starts_at: '2026-12-15T03:30:00.000Z',
  expires_at: null,
  created_at: '2026-12-14T10:00:00.000Z'
};

function renderPage() {
  return render(
    <MemoryRouter>
      <NoticesPage />
    </MemoryRouter>
  );
}

beforeEach(() => {
  mocks.useDistrictsQuery.mockReturnValue({
    data: { items: [{ id: 5, name_bn: 'রাজশাহী', name_en: 'Rajshahi' }] }
  } as never);
});

describe('NoticesPage', () => {
  it('renders notices as plain text with no phone numbers', () => {
    mocks.useNoticesQuery.mockReturnValue({
      data: { items: [notice] },
      isLoading: false
    } as never);

    renderPage();
    expect(screen.getByText('জাতীয় নোটিশ')).toBeInTheDocument();
    expect(screen.getByTestId('notice-card')).toBeInTheDocument();
    expect(screen.queryByText(/\+8801/)).not.toBeInTheDocument();
  });

  it('shows the empty state when there are no notices', () => {
    mocks.useNoticesQuery.mockReturnValue({
      data: { items: [] },
      isLoading: false
    } as never);

    renderPage();
    expect(screen.getByText('এখন কোনো নোটিশ নেই')).toBeInTheDocument();
  });

  it('offers the district filter with the district list', () => {
    mocks.useNoticesQuery.mockReturnValue({
      data: { items: [notice] },
      isLoading: false
    } as never);

    renderPage();
    const filter = screen.getAllByRole('combobox')[0];
    expect(filter).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /রাজশাহী/ })).toBeInTheDocument();
  });
});
