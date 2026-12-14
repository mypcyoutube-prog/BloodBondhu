import { describe, expect, it } from 'vitest';
import { formatNumber, safeUrl, shortName, timeAgo, toBanglaDigits } from '@/lib/utils';

describe('toBanglaDigits', () => {
  it('converts ASCII digits to Bangla digits', () => {
    expect(toBanglaDigits('0123456789')).toBe('০১২৩৪৫৬৭৮৯');
    expect(toBanglaDigits(12345)).toBe('১২৩৪৫');
  });

  it('keeps non-digit characters unchanged', () => {
    expect(toBanglaDigits('+8801712')).toBe('+৮৮০১৭১২');
  });
});

describe('formatNumber', () => {
  it('formats in Bangla digits for bn locale', () => {
    expect(formatNumber(50000, 'bn')).toBe('৫০,০০০');
  });

  it('formats with separators for en locale', () => {
    expect(formatNumber(50000, 'en')).toBe('50,000');
  });

  it('returns a dash for null/undefined', () => {
    expect(formatNumber(null)).toBe('—');
    expect(formatNumber(undefined)).toBe('—');
  });
});

describe('shortName', () => {
  it('shows first name and last initial', () => {
    expect(shortName('রফিকুল ইসলাম')).toBe('রফিকুল ই.');
  });

  it('returns the single name as-is', () => {
    expect(shortName('রফিক')).toBe('রফিক');
  });

  it('handles null/empty', () => {
    expect(shortName(null)).toBe('—');
    expect(shortName('')).toBe('—');
  });
});

describe('safeUrl', () => {
  it('allows http(s) URLs', () => {
    expect(safeUrl('https://example.com/a')).toBe('https://example.com/a');
  });

  it('rejects javascript: and broken URLs', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('not a url')).toBeNull();
    expect(safeUrl(null)).toBeNull();
  });
});

describe('timeAgo', () => {
  it('renders Bangla minutes-ago label', () => {
    const fiveMinsAgo = new Date(Date.now() - 5 * 60000).toISOString();
    expect(timeAgo(fiveMinsAgo, 'bn')).toBe('৫ মিনিট আগে');
  });

  it('renders English hours-ago label', () => {
    const twoHoursAgo = new Date(Date.now() - 120 * 60000).toISOString();
    expect(timeAgo(twoHoursAgo, 'en')).toBe('2h ago');
  });
});
