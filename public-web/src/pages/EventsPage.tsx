import { useTranslation } from 'react-i18next';
import { MapPin } from 'lucide-react';
import { useEventsQuery } from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { formatDateTime } from '@/lib/utils';
import { Card, EmptyState, Skeleton } from '@/components/ui';

export function EventsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const { data, isLoading } = useEventsQuery({ days: 60 });

  useSeo({
    title: `${t('events.title')} — BloodBD`,
    description: t('events.title'),
    path: '/events',
    jsonLd: (data?.items ?? []).slice(0, 10).length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          itemListElement: (data?.items ?? []).slice(0, 10).map((e, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            item: {
              '@type': 'Event',
              name: e.title,
              startDate: e.starts_at,
              location: e.venue ?? undefined
            }
          }))
        }
      : null
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('events.title')}</h1>
      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : (data?.items ?? []).length === 0 ? (
        <EmptyState title={t('events.empty')} />
      ) : (
        <div className="space-y-3">
          {(data?.items ?? []).map((e) => (
            <Card key={e.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{e.title}</h2>
                  <p className="mt-1 flex items-center gap-1 text-sm text-gray-500">
                    <MapPin className="h-4 w-4" />
                    {e.venue ?? '—'}
                    {lang === 'bn'
                      ? [e.upazila_bn, e.district_bn].filter(Boolean).length > 0
                        ? ` · ${[e.upazila_bn, e.district_bn].filter(Boolean).join(', ')}`
                        : ''
                      : [e.upazila_en, e.district_en].filter(Boolean).length > 0
                        ? ` · ${[e.upazila_en, e.district_en].filter(Boolean).join(', ')}`
                        : ''}
                  </p>
                  <p className="mt-1 text-sm">{formatDateTime(e.starts_at, lang)}</p>
                  {e.description ? <p className="mt-2 text-sm text-gray-600">{e.description}</p> : null}
                </div>
                <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary">
                  {e.interest_count} {t('events.interested')}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
