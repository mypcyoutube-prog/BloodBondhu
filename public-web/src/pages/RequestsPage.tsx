import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRequestsQuery } from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { timeAgo } from '@/lib/utils';
import { Button, Card, EmptyState, Skeleton } from '@/components/ui';

export function RequestsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const { data, isLoading, isError, refetch } = useRequestsQuery({ limit: 20 });

  useSeo({
    title: `${t('requests.title')} — BloodBD`,
    description: t('requests.title'),
    path: '/requests'
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('requests.title')}</h1>
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState title={t('common.error')} action={<Button variant="outline" onClick={() => refetch()}>{t('common.retry')}</Button>} />
      ) : (data?.items ?? []).length === 0 ? (
        <EmptyState title={t('requests.empty')} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {(data?.items ?? []).map((r) => (
            <Link key={r.id} to={`/requests/${r.id}`} className="block">
              <Card className="flex h-full items-center gap-4 p-4 transition-shadow hover:shadow-md">
                <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full bg-primary text-white">
                  <span className="text-sm font-bold leading-none">{r.blood_group}</span>
                  <span className="text-[10px] leading-none">
                    {r.bags} {t('requests.bags')}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{r.hospital_name ?? '—'}</p>
                  <p className="truncate text-xs text-gray-500">
                    {lang === 'bn'
                      ? [r.upazila_bn, r.district_bn].filter(Boolean).join(', ')
                      : [r.upazila_en, r.district_en].filter(Boolean).join(', ')}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-xs">
                    {r.is_urgent ? (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 font-semibold text-red-700">
                        {t('requests.urgent')}
                      </span>
                    ) : null}
                    <span className="text-gray-400">{timeAgo(r.created_at, lang)}</span>
                  </p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
