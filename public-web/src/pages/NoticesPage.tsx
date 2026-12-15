import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { useDistrictsQuery, useNoticesQuery, type PublicNotice } from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { Button, EmptyState, Select, Skeleton } from '@/components/ui';
import { NoticeCard } from '@/components/NoticeCard';

const PAGE_SIZE = 12;

export function NoticesPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const [districtId, setDistrictId] = React.useState<number | undefined>(undefined);
  const [type, setType] = React.useState<string>('');
  const [page, setPage] = React.useState(1);

  const { data, isLoading } = useNoticesQuery({
    district_id: districtId,
    limit: 50
  });
  const districts = useDistrictsQuery();

  useSeo({
    title: `${t('notices.title')} — BloodBD`,
    description: t('notices.title'),
    path: '/notices'
  });

  const items: PublicNotice[] = React.useMemo(() => {
    let list = data?.items ?? [];
    if (type) list = list.filter((n) => n.type === type);
    const start = (page - 1) * PAGE_SIZE;
    return list.slice(start, start + PAGE_SIZE);
  }, [data, type, page]);

  const total = (data?.items ?? []).filter((n) => !type || n.type === type).length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('notices.title')}</h1>
      <div className="flex flex-wrap gap-2">
        <Select
          value={districtId ?? ''}
          onChange={(e) => {
            setDistrictId(e.target.value ? Number(e.target.value) : undefined);
            setPage(1);
          }}
          className="max-w-[220px]"
          aria-label={t('notices.filterDistrict')}
        >
          <option value="">{t('notices.filterDistrict')} — {t('common.viewAll')}</option>
          {(districts.data?.items ?? []).map((d) => (
            <option key={d.id} value={d.id}>
              {lang === 'bn' ? d.name_bn : d.name_en}
            </option>
          ))}
        </Select>
        <Select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
          className="max-w-[180px]"
        >
          <option value="">{t('common.viewAll')}</option>
          <option value="general">{t('notices.type_general')}</option>
          <option value="urgent">{t('notices.type_urgent')}</option>
          <option value="event">{t('notices.type_event')}</option>
          <option value="safety">{t('notices.type_safety')}</option>
        </Select>
      </div>
      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState title={t('notices.empty')} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((n) => (
            <NoticeCard key={n.id} notice={n} lang={lang} linkTo={`/notices/${n.id}`} />
          ))}
        </div>
      )}
      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="default" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            ‹
          </Button>
          <span className="text-sm text-gray-600">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="default"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            ›
          </Button>
        </div>
      ) : null}
    </div>
  );
}
