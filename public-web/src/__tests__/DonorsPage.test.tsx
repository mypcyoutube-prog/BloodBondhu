import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { useDonorsQuery } from '@/api/publicApi';
import { DonorsPage } from '@/pages/DonorsPage';

const contactMock = vi.fn(() => ({ unwrap: () => Promise.resolve({ phone: '+8801712345678' }) }));

vi.mock('@/api/publicApi', () => ({
  useDistrictsQuery: vi.fn(() => ({
    data: { items: [{ id: 5, name_bn: 'রাজশাহী', name_en: 'Rajshahi' }] }
  })),
  useUpazilasQuery: vi.fn(() => ({
    data: { items: [{ id: 51, name_bn: 'পবা', name_en: 'Paba' }] }
  })),
  useUnionsQuery: vi.fn(() => ({
    data: { items: [{ id: 511, name_bn: 'হড়গ্রাম', name_en: 'Hargram' }] }
  })),
  useDonorsQuery: vi.fn(() => ({
    data: {
      items: [
        {
          id: 101,
          name: 'রফিকুল ইসলাম',
          blood_group: 'O-',
          district_bn: 'রাজশাহী',
          district_en: 'Rajshahi',
          upazila_bn: 'পবা',
          upazila_en: 'Paba',
          union_bn: 'হড়গ্রাম',
          union_en: 'Hargram',
          is_verified: 1
        }
      ],
      meta: { total: 1, widened: false, searched_level: 'union' }
    },
    isLoading: false
  }))
}));

vi.mock('@/api/authApi', () => ({
  useDonorContactMutation: vi.fn(() => [contactMock])
}));

let mockSession: unknown = null;
vi.mock('@/app/hooks', () => ({
  useSession: vi.fn(() => mockSession)
}));

function renderPage(initial = '/donors?blood_group=O-&district_id=5&upazila_id=51') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <DonorsPage />
    </MemoryRouter>
  );
}

function checkboxFor(labelText: RegExp): HTMLInputElement {
  const label = screen.getByText(labelText).closest('label');
  if (!label) throw new Error('label not found');
  return label.querySelector('input') as HTMLInputElement;
}

describe('DonorsPage filters', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession = { user: { id: 1 } };
  });

  it('lets district sadar and upazila sadar be ticked independently', async () => {
    renderPage();
    const user = userEvent.setup();
    const districtSadar = checkboxFor(/শুধু জেলা সদর/);
    const upazilaSadar = checkboxFor(/শুধু উপজেলা সদর/);

    await user.click(districtSadar);
    expect(districtSadar.checked).toBe(true);
    expect(upazilaSadar.checked).toBe(false);

    await user.click(upazilaSadar);
    expect(upazilaSadar.checked).toBe(true);
    expect(districtSadar.checked).toBe(true);
  });

  it('has a whole-district checkbox and no availability filter', () => {
    renderPage();
    expect(checkboxFor(/পুরো জেলা/)).toBeTruthy();
    expect(screen.queryByText(/শুধু এখন রক্ত দিতে পারবেন/)).not.toBeInTheDocument();
  });

  it('upazila sadar is disabled until an upazila is chosen', () => {
    renderPage('/donors?blood_group=O-&district_id=5');
    expect(checkboxFor(/শুধু উপজেলা সদর/).disabled).toBe(true);
    expect(checkboxFor(/শুধু জেলা সদর/).disabled).toBe(false);
  });
});

describe('DonorsPage privacy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession = null;
  });

  it('shows no phone number and blocks the call button for guests', async () => {
    renderPage();
    const user = userEvent.setup();
    expect(screen.getByText('রফিকুল ইসলাম')).toBeInTheDocument();
    expect(document.body.innerHTML).not.toMatch(/\+8801[3-9]\d{8}/);

    await user.click(screen.getByRole('button', { name: /কল/ }));
    expect(await screen.findByText('নম্বর দেখতে লগইন করুন')).toBeInTheDocument();
    expect(contactMock).not.toHaveBeenCalled();
    expect(document.body.innerHTML).not.toMatch(/\+8801[3-9]\d{8}/);
  });

  it('reveals the number through the rate-limited endpoint only for logged-in users', async () => {
    mockSession = { user: { id: 1 } };
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /কল/ }));
    expect(contactMock).toHaveBeenCalledWith(101);
    const telLink = await screen.findByRole('link', { name: /8801712345678/ });
    expect(telLink.getAttribute('href')).toBe('tel:+8801712345678');
  });

  it('never shows the auto-widen banner', () => {
    vi.mocked(useDonorsQuery).mockReturnValueOnce({
      data: {
        items: [],
        meta: { total: 0, widened: true, searched_level: 'upazila' }
      },
      isLoading: false
    } as never);
    renderPage();
    expect(screen.queryByText(/দেখানো হচ্ছে/)).not.toBeInTheDocument();
    expect(screen.getByText(/কোনো ডোনার পাওয়া যায়নি/)).toBeInTheDocument();
  });
});
