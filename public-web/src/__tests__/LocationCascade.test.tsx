import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { BloodGroupPicker, LocationCascade } from '@/components/LocationCascade';

vi.mock('@/api/publicApi', () => ({
  useDistrictsQuery: vi.fn(() => ({
    data: { items: [{ id: 5, name_bn: 'রাজশাহী', name_en: 'Rajshahi' }, { id: 1, name_bn: 'ঢাকা', name_en: 'Dhaka' }] }
  })),
  useUpazilasQuery: vi.fn(() => ({
    data: { items: [{ id: 51, name_bn: 'পবা', name_en: 'Paba' }, { id: 52, name_bn: 'বাগমারা', name_en: 'Bagmara' }] }
  })),
  useUnionsQuery: vi.fn(() => ({
    data: { items: [{ id: 511, name_bn: 'হড়গ্রাম', name_en: 'Hargram' }] }
  }))
}));

describe('LocationCascade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists districts and enables upazila only after district is chosen', () => {
    render(
      <LocationCascade
        districtId={null}
        upazilaId={null}
        unionId={null}
        onChange={() => undefined}
      />
    );
    expect(screen.getByLabelText('জেলা')).toBeEnabled();
    expect(screen.getByLabelText('উপজেলা')).toBeDisabled();
    expect(screen.getByLabelText('ইউনিয়ন')).toBeDisabled();
  });

  it('resets upazila and union when the district changes', async () => {
    const onChange = vi.fn();
    render(
      <LocationCascade
        districtId={5}
        upazilaId={51}
        unionId={511}
        onChange={onChange}
      />
    );
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('জেলা'), '1');
    expect(onChange).toHaveBeenCalledWith({ districtId: 1, upazilaId: null, unionId: null });
  });

  it('resets union when the upazila changes', async () => {
    const onChange = vi.fn();
    render(
      <LocationCascade
        districtId={5}
        upazilaId={51}
        unionId={511}
        onChange={onChange}
      />
    );
    const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText('উপজেলা'), '52');
    expect(onChange).toHaveBeenCalledWith({ districtId: 5, upazilaId: 52, unionId: null });
  });

  it('hides the union select when allowUnion=false', () => {
    render(
      <LocationCascade
        districtId={5}
        upazilaId={51}
        unionId={null}
        onChange={() => undefined}
        allowUnion={false}
      />
    );
    expect(screen.queryByLabelText('ইউনিয়ন')).not.toBeInTheDocument();
  });
});

describe('BloodGroupPicker', () => {
  it('renders a select with placeholder and 8 groups', () => {
    render(<BloodGroupPicker value="" onChange={vi.fn()} />);
    const select = screen.getByRole('combobox', { name: /রক্তের গ্রুপ/ });
    expect(select).toBeInTheDocument();
    const options = within(select).getAllByRole('option');
    expect(options).toHaveLength(9);
    expect(options[0]).toHaveTextContent('নির্বাচন করুন');
  });

  it('selects a group and calls onChange', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<BloodGroupPicker value="" onChange={onChange} />);
    await user.selectOptions(screen.getByRole('combobox', { name: /রক্তের গ্রুপ/ }), 'O-');
    expect(onChange).toHaveBeenCalledWith('O-');
  });
});
