import i18n from '@/i18n';

export interface LocalizedName {
  id?: number;
  name_bn: string | null;
  name_en: string;
}

export function locName(row: LocalizedName | null | undefined): string {
  if (!row) return '';
  return i18n.language.startsWith('bn') ? row.name_bn ?? row.name_en : row.name_en;
}

export function sortByName<T extends LocalizedName>(items: T[]): T[] {
  const collator = new Intl.Collator(i18n.language.startsWith('bn') ? 'bn' : 'en');
  return [...items].sort((a, b) => collator.compare(locName(a), locName(b)));
}
