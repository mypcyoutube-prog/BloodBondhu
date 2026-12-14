import { afterAll, describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import { locName, sortByName } from '@/lib/locations';

describe('location name helpers', () => {
  const rows = [
    { id: 1, name_bn: 'ঢাকা', name_en: 'Dhaka' },
    { id: 2, name_bn: 'চট্টগ্রাম', name_en: 'Chattogram' },
    { id: 3, name_bn: 'বরিশাল', name_en: 'Barishal' }
  ];

  afterAll(async () => {
    await i18n.changeLanguage('bn');
  });

  it('shows Bangla names sorted in Bangla alphabetical order when language is bn', async () => {
    await i18n.changeLanguage('bn');
    expect(locName(rows[0])).toBe('ঢাকা');
    expect(sortByName(rows).map((r) => locName(r))).toEqual(['চট্টগ্রাম', 'ঢাকা', 'বরিশাল']);
  });

  it('shows English names sorted in English alphabetical order when language is en', async () => {
    await i18n.changeLanguage('en');
    expect(locName(rows[0])).toBe('Dhaka');
    expect(sortByName(rows).map((r) => locName(r))).toEqual(['Barishal', 'Chattogram', 'Dhaka']);
  });

  it('falls back to the English name when the Bangla name is missing', async () => {
    await i18n.changeLanguage('bn');
    expect(locName({ id: 4, name_bn: null, name_en: 'Rangpur' })).toBe('Rangpur');
    expect(locName(null)).toBe('');
  });
});
