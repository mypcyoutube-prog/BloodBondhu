import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  BadgeCheck,
  ChevronRight,
  Droplet,
  MapPin,
  HandHeart,
  Smartphone,
  UserPlus,
  Users
} from 'lucide-react';
import {
  useStatsQuery,
  useRequestsQuery,
  useHospitalsQuery,
  useEventsQuery,
  useBannersQuery,
  useFeaturedDonorsQuery
} from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { SITE_URL, PLAY_STORE_URL } from '@/lib/constants';
import { useSession } from '@/app/hooks';
import { formatNumber, timeAgo } from '@/lib/utils';
import { Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { noticeDateLabel } from '@/components/NoticeCard';
import { NoticeCardsSlider } from '@/components/NoticeCardsSlider';
import { NoticeBannerBar, NoticeTicker } from '@/components/NoticeBar';
import { BloodGroupPicker, LocationCascade } from '@/components/LocationCascade';
import * as React from 'react';

const bloodCompatibility: Record<string, string[]> = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-']
};

export function HomePage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const session = useSession();
  const stats = useStatsQuery();
  const banners = useBannersQuery();
  const featured = useFeaturedDonorsQuery();
  const urgent = useRequestsQuery({ is_urgent: true, limit: 5 });
  const previewHospitals = useHospitalsQuery({ limit: 3 });
  const previewEvents = useEventsQuery({ days: 60 });

  const [blood, setBlood] = React.useState('');
  const [bgError, setBgError] = React.useState(false);
  const [districtId, setDistrictId] = React.useState<number | null>(null);
  const [upazilaId, setUpazilaId] = React.useState<number | null>(null);
  const [unionId, setUnionId] = React.useState<number | null>(null);

  const faqJsonLd = React.useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [1, 2, 3, 4, 5].map((n) => ({
        '@type': 'Question',
        name: t(`home.faqQ${n}`),
        acceptedAnswer: { '@type': 'Answer', text: t(`home.faqA${n}`) }
      }))
    }),
    [t]
  );

  useSeo({
    title: 'BloodBD — রক্তদানের নেটওয়ার্ক',
    description: t('home.heroSubtitle'),
    path: '/',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'BloodBD',
        url: SITE_URL,
        description: t('home.heroSubtitle')
      },
      faqJsonLd
    ]
  });

  const search = () => {
    if (!blood) {
      setBgError(true);
      return;
    }
    const params = new URLSearchParams();
    if (blood) params.set('blood_group', blood);
    if (districtId) params.set('district_id', String(districtId));
    if (upazilaId) params.set('upazila_id', String(upazilaId));
    if (unionId) params.set('union_id', String(unionId));
    window.location.href = `/donors?${params.toString()}`;
  };

  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-gradient-to-b from-primary-50 to-white p-8 text-center">
        <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">{t('home.heroTitle')}</h1>
        <p className="mx-auto mt-3 max-w-xl text-gray-600">{t('home.heroSubtitle')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/donors">
            <Button size="lg">{t('home.findDonor')}</Button>
          </Link>
          <a href={PLAY_STORE_URL} rel="noopener">
            <Button size="lg" variant="outline">
              <Smartphone className="h-5 w-5" />
              {t('home.downloadApp')}
            </Button>
          </a>
        </div>
      </section>

      <div className="space-y-3">
        <NoticeBannerBar />
        <NoticeTicker />
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('home.noticesTitle')}</h2>
          <Link to="/notices" className="text-sm text-primary hover:underline">
            {t('notices.viewAll')}
          </Link>
        </div>
        <NoticeCardsSlider lang={lang} />
      </section>

      <section>
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-semibold">{t('home.findDonor')}</h2>
          <div className="space-y-4">
            <div className="space-y-1">
              <BloodGroupPicker
                value={blood}
                onChange={(g) => {
                  setBlood(g);
                  setBgError(false);
                }}
                id="home-bg"
              />
              {bgError ? <p className="text-sm text-red-600">{t('donors.selectBloodGroup')}</p> : null}
            </div>
            <LocationCascade
              districtId={districtId}
              upazilaId={upazilaId}
              unionId={unionId}
              onChange={(v) => {
                setDistrictId(v.districtId);
                setUpazilaId(v.upazilaId);
                setUnionId(v.unionId);
              }}
            />
            <Button onClick={search} disabled={!districtId} size="lg" className="w-full sm:w-auto">
              {t('donors.search')}
            </Button>
          </div>
        </Card>
      </section>

      {(banners.data?.items ?? []).length > 0 ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(banners.data?.items ?? []).map((b) => {
            const title = lang === 'bn' ? b.title_bn : b.title_en;
            const subtitle = (lang === 'bn' ? b.subtitle_bn : b.subtitle_en) ?? '';
            const cta = (lang === 'bn' ? b.cta_label_bn : b.cta_label_en) ?? '';
            return (
              <Card key={b.id} className="overflow-hidden bg-gradient-to-br from-brand-600 to-brand-700 p-5 text-white">
                <h3 className="font-semibold">{title}</h3>
                {subtitle ? <p className="mt-1 text-sm text-white/80">{subtitle}</p> : null}
                {cta && b.link_url ? (
                  <Link to={b.link_url} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-white hover:underline">
                    {cta} <ChevronRight className="h-4 w-4" />
                  </Link>
                ) : null}
              </Card>
            );
          })}
        </section>
      ) : null}

      <section className="grid grid-cols-2 gap-4 text-center sm:grid-cols-4">
        {[
          {
            icon: <Users className="h-6 w-6" />,
            label: t('home.donors'),
            value: stats.data?.donors,
            delta: stats.data?.new_donors_this_month
          },
          { icon: <Droplet className="h-6 w-6" />, label: t('home.fulfilled'), value: stats.data?.fulfilled_requests },
          { icon: <UserPlus className="h-6 w-6" />, label: t('home.districts'), value: stats.data?.districts_covered },
          { icon: <AlertTriangle className="h-6 w-6" />, label: t('home.urgentRequestsStat'), value: stats.data?.urgent_requests }
        ].map((s, i) => (
          <Card key={i} className="p-4">
            <div className="mx-auto w-fit text-primary">{s.icon}</div>
            <p className="mt-2 text-2xl font-bold">
              {stats.isLoading ? <Skeleton className="h-8 w-16" /> : formatNumber(s.value, lang)}
            </p>
            <p className="text-xs text-gray-500">{s.label}</p>
            {'delta' in s && s.delta != null && s.delta > 0 ? (
              <p className="mt-1 text-[11px] font-medium text-green-600">
                ↑ {formatNumber(s.delta, lang)} {t('home.thisMonth')}
              </p>
            ) : null}
          </Card>
        ))}
      </section>

      {(featured.data?.items ?? []).length > 0 ? (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t('home.featuredDonors')}</h2>
            <Link to="/donors" className="text-sm text-primary hover:underline">
              {t('common.viewAll')}
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(featured.data?.items ?? []).map((d) => (
              <Link key={d.id} to={`/donors/${d.id}`} className="block">
                <Card className="flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-50 text-sm font-bold text-primary">
                    {d.name.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-sm font-medium">
                      <span className="truncate">{d.name}</span>
                      {d.is_verified ? <BadgeCheck className="h-4 w-4 shrink-0 text-green-600" /> : null}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {lang === 'bn'
                        ? [d.upazila_name_bn, d.district_name_bn].filter(Boolean).join(', ')
                        : [d.upazila_name_en, d.district_name_en].filter(Boolean).join(', ') || '—'}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                    {d.blood_group}
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('home.urgent')}</h2>
          <Link to="/requests" className="text-sm text-primary hover:underline">
            {t('common.viewAll')}
          </Link>
        </div>
        {urgent.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (urgent.data?.items ?? []).length === 0 ? (
          <EmptyState title={t('home.urgentEmpty')} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(urgent.data?.items ?? []).map((r) => (
              <Link key={r.id} to={`/requests/${r.id}`} className="block">
                <Card className="flex items-center gap-4 p-4 transition-shadow hover:shadow-md">
                  <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full bg-primary text-white">
                    <span className="text-sm font-bold leading-none">{r.blood_group}</span>
                    <span className="text-[10px] leading-none">{r.bags} {t('requests.bags')}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {r.hospital_name ?? '—'}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {lang === 'bn'
                        ? [r.upazila_bn, r.district_bn].filter(Boolean).join(', ')
                        : [r.upazila_en, r.district_en].filter(Boolean).join(', ')}
                      {' · '}
                      {timeAgo(r.created_at, lang)}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
        {!session ? (
          <p className="mt-2 text-xs text-gray-500">
            {t('requests.loginToContact')} — <Link to="/login" className="text-primary hover:underline">{t('nav.login')}</Link>
          </p>
        ) : null}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('home.hospitalsTitle')}</h2>
          <Link to="/hospitals" className="text-sm text-primary hover:underline">
            {t('common.viewAll')}
          </Link>
        </div>
        {previewHospitals.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (previewHospitals.data?.items ?? []).length === 0 ? (
          <EmptyState title={t('hospitals.empty')} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {(previewHospitals.data?.items ?? []).map((h) => (
              <Link key={h.id} to="/hospitals" className="block">
                <Card className="flex items-center gap-3 p-4 transition-shadow hover:shadow-md">
                  <MapPin className="h-5 w-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {lang === 'bn' && h.name_bn ? h.name_bn : h.name}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {t(`hospitals.${h.type}`, h.type)}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t('home.eventsTitle')}</h2>
          <Link to="/events" className="text-sm text-primary hover:underline">
            {t('common.viewAll')}
          </Link>
        </div>
        {previewEvents.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : (previewEvents.data?.items ?? []).length === 0 ? (
          <EmptyState title={t('events.empty')} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {(previewEvents.data?.items ?? []).slice(0, 3).map((e) => (
              <Link key={e.id} to="/events" className="block">
                <Card className="p-4 transition-shadow hover:shadow-md">
                  <p className="truncate text-sm font-medium">{e.title}</p>
                  <p className="truncate text-xs text-gray-500">{e.venue ?? ''}</p>
                  <p className="mt-1 text-xs text-gray-500">{noticeDateLabel(e.starts_at, lang)}</p>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">{t('home.howItWorks')}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="p-5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                {formatNumber(n, lang)}
              </div>
              <h3 className="mt-3 font-semibold">{t(`home.step${n}Title`)}</h3>
              <p className="mt-1 text-sm text-gray-500">{t(`home.step${n}Desc`)}</p>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">{t('home.compatTitle')}</h2>
        <p className="mb-3 text-sm text-gray-500">{t('home.compatReceive')}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(bloodCompatibility).map(([group, donors]) => (
            <Card key={group} className="p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                  {group}
                </span>
                <div className="flex flex-wrap gap-1">
                  {donors.map((d) => (
                    <span
                      key={d}
                      className="rounded-full border bg-gray-50 px-2 py-0.5 text-xs text-gray-700"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-orange-200 bg-orange-50 p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-orange-600" />
          <div>
            <h2 className="font-semibold text-orange-800">{t('home.scamTitle')}</h2>
            <p className="mt-1 text-sm text-orange-700">{t('home.scamBody')}</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-primary-50 p-8 text-center">
        <HandHeart className="mx-auto h-10 w-10 text-primary" />
        <h2 className="mt-3 text-xl font-bold text-gray-900">{t('home.volunteerTitle')}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-gray-600">{t('home.volunteerBody')}</p>
        <Link to="/volunteer">
          <Button size="lg" className="mt-4">{t('home.volunteerCta')}</Button>
        </Link>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">{t('home.faq')}</h2>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <details key={n} className="rounded-lg border bg-white p-4">
              <summary className="cursor-pointer font-medium">{t(`home.faqQ${n}`)}</summary>
              <p className="mt-2 text-sm text-gray-600">{t(`home.faqA${n}`)}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
