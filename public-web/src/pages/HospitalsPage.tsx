import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin } from 'lucide-react';
import { useHospitalsQuery } from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { safeUrl } from '@/lib/utils';
import { Button, Card, EmptyState, Input, Select, Skeleton } from '@/components/ui';

export function HospitalsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const [q, setQ] = React.useState('');
  const [type, setType] = React.useState('');
  const [page, setPage] = React.useState(1);
  const { data, isLoading } = useHospitalsQuery({ q: q || undefined, type: type || undefined, page, limit: 20 });

  useSeo({
    title: `${t('hospitals.title')} — BloodBD`,
    description: t('hospitals.title'),
    path: '/hospitals'
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('hospitals.title')}</h1>
      <div className="flex flex-wrap gap-2">
        <Input placeholder={t('hospitals.search')} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="max-w-xs" />
        <Select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="max-w-[180px]">
          <option value="">{t('common.viewAll')}</option>
          <option value="hospital">{t('hospitals.hospital')}</option>
          <option value="blood_bank">{t('hospitals.blood_bank')}</option>
          <option value="diagnostic">{t('hospitals.diagnostic')}</option>
        </Select>
      </div>
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : (data?.items ?? []).length === 0 ? (
        <EmptyState title={t('hospitals.empty')} />
      ) : (
        <div className="space-y-2">
          {(data?.items ?? []).map((h) => (
            <Card key={h.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate font-medium">{lang === 'bn' && h.name_bn ? h.name_bn : h.name}</p>
                <p className="truncate text-xs text-gray-500">
                  {lang === 'bn'
                    ? [h.upazila_bn, h.district_bn].filter(Boolean).join(', ')
                    : [h.upazila_en, h.district_en].filter(Boolean).join(', ')}
                  {' · '}
                  {t(`hospitals.${h.type}`, h.type)}
                </p>
              </div>
              {safeUrl(h.map_link) ? (
                <a href={safeUrl(h.map_link) ?? '#'} target="_blank" rel="noopener">
                  <Button variant="outline" size="default">
                    <MapPin className="h-4 w-4" />
                    {t('hospitals.map')}
                  </Button>
                </a>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
