import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function formatNumber(n?: number | null, lang = 'bn'): string {
  if (n === null || n === undefined) return '—';
  const s = n.toLocaleString('en-US');
  return lang === 'bn' ? toBanglaDigits(s) : s;
}

export function formatDate(value?: string | null, lang = 'bn'): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const s = d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  return s;
}

export function formatDateTime(value?: string | null, lang = 'bn'): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const s = d.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return s;
}

export function timeAgo(value: string, lang = 'bn'): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  const units: [number, string, string][] = [
    [525600, 'বছর', 'y'],
    [1440, 'দিন', 'd'],
    [60, 'ঘণ্টা', 'h'],
  ];
  for (const [div, bn, en] of units) {
    if (mins >= div) {
      const v = Math.floor(mins / div);
      const label = lang === 'bn' ? `${toBanglaDigits(v)} ${bn} আগে` : `${v}${en} ago`;
      return label;
    }
  }
  return lang === 'bn' ? `${toBanglaDigits(mins)} মিনিট আগে` : `${mins}m ago`;
}

export function safeUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function shortName(fullName?: string | null): string {
  if (!fullName) return '—';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}
