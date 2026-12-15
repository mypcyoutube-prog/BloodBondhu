import * as React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, Phone } from 'lucide-react';
import { useDonorsQuery, useDistrictsQuery, useUpazilasQuery, useUnionsQuery, type DonorResult } from '@/api/publicApi';
import { useDonorContactMutation } from '@/api/authApi';
import { useSeo } from '@/lib/seo';
import { useSession } from '@/app/hooks';
import { formatNumber } from '@/lib/utils';
import { Button, Card, EmptyState, Label, Select, Skeleton } from '@/components/ui';
import { BloodGroupPicker } from '@/components/LocationCascade';
import { locName, sortByName } from '@/lib/locations';

export function DonorsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const session = useSession();
  const [params] = useSearchParams();
  const [contact] = useDonorContactMutation();
  const [revealError, setRevealError] = React.useState<string | null>(null);
  const [revealed, setRevealed] = React.useState<Record<number, string>>({});

  const [blood, setBlood] = React.useState(params.get('blood_group') ?? '');
  const [districtId, setDistrictId] = React.useState<number | null>(
    params.get('district_id') ? Number(params.get('district_id')) : null
  );
  const [upazilaId, setUpazilaId] = React.useState<number | null>(
    params.get('upazila_id') ? Number(params.get('upazila_id')) : null
  );
  const [unionId, setUnionId] = React.useState<number | null>(
    params.get('union_id') ? Number(params.get('union_id')) : null
  );
  const [districtSadar, setDistrictSadar] = React.useState(false);
  const [upazilaSadar, setUpazilaSadar] = React.useState(false);
  const [wholeDistrict, setWholeDistrict] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(
    () => !!params.get('blood_group') && !!params.get('district_id')
  );
  const [page, setPage] = React.useState(1);
  const [searchNonce, setSearchNonce] = React.useState(0);

  useSeo({
    title: `${t('donors.title')} — BloodBD`,
    description: t('donors.title'),
    path: '/donors',
    noindex: true
  });

  const districts = useDistrictsQuery();
  const upazilas = useUpazilasQuery(districtId ?? 0, { skip: !districtId });
  const unions = useUnionsQuery(upazilaId ?? 0, { skip: !upazilaId });

  const search = () => {
    setSubmitted(true);
    setPage(1);
    setSearchNonce((n) => n + 1);
  };

  const canSearch = !!blood && !!districtId;
  const donors = useDonorsQuery(
    {
      blood_group: blood,
      district_id: districtId ?? 0,
      upazila_id: wholeDistrict ? undefined : (upazilaId ?? undefined),
      union_id: wholeDistrict ? undefined : (unionId ?? undefined),
      sadar: upazilaSadar ? 'upazila' : districtSadar ? 'district' : undefined,
      available: 0,
      eligible_only: 1,
      widen: 0,
      page,
      limit: 20,
      nonce: searchNonce
    },
    { skip: !canSearch || !submitted }
  );

  const items = donors.data?.items ?? [];

  const call = async (d: DonorResult) => {
    setRevealError(null);
    if (!session) {
      setRevealError(t('donors.loginToCall'));
      return;
    }
    try {
      const res = await contact(d.id).unwrap();
      setRevealed((prev) => ({ ...prev, [d.id]: res.phone }));
    } catch {
      setRevealError(t('common.error'));
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">{t('donors.title')}</h1>

      <Card className="space-y-4 p-5">
        <BloodGroupPicker value={blood} onChange={(g) => { setBlood(g); setSubmitted(false); }} id="donors-bg" />
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="d-district">{t('donors.district')}</Label>
            <Select
              id="d-district"
              value={districtId ?? ''}
              onChange={(e) => { setDistrictId(e.target.value ? Number(e.target.value) : null); setUpazilaId(null); setUnionId(null); setSubmitted(false); }}
            >
              <option value="">{t('donors.select')}</option>
              {sortByName(districts.data?.items ?? []).map((d) => (
                <option key={d.id} value={d.id}>{locName(d)}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="d-upazila">{t('donors.upazila')}</Label>
            <Select
              id="d-upazila"
              value={upazilaId ?? ''}
              disabled={!districtId}
              onChange={(e) => { setUpazilaId(e.target.value ? Number(e.target.value) : null); setUnionId(null); setSubmitted(false); }}
            >
              <option value="">{t('donors.any')}</option>
              {sortByName(upazilas.data?.items ?? []).map((u) => (
                <option key={u.id} value={u.id}>{locName(u)}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="d-union">{t('donors.union')}</Label>
            <Select
              id="d-union"
              value={unionId ?? ''}
              disabled={!upazilaId}
              onChange={(e) => { setUnionId(e.target.value ? Number(e.target.value) : null); setSubmitted(false); }}
            >
              <option value="">{t('donors.any')}</option>
              {sortByName(unions.data?.items ?? []).map((u) => (
                <option key={u.id} value={u.id}>{locName(u)}</option>
              ))}
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={districtSadar}
              onChange={(e) => { setDistrictSadar(e.target.checked); setSubmitted(false); }}
            />
            {t('donors.districtSadar')}
          </label>
          <label
            className="flex items-center gap-2 text-sm"
            title={!upazilaId ? t('donors.upazilaSadarHint') : undefined}
          >
            <input
              type="checkbox"
              checked={upazilaSadar}
              disabled={!upazilaId}
              onChange={(e) => { setUpazilaSadar(e.target.checked); setSubmitted(false); }}
            />
            {t('donors.upazilaSadar')}
            {!upazilaId ? (
              <span className="text-xs text-gray-400">{t('donors.upazilaSadarHint')}</span>
            ) : null}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={wholeDistrict}
              onChange={(e) => { setWholeDistrict(e.target.checked); setSubmitted(false); }}
            />
            {t('donors.wholeDistrict')}
          </label>
          <Button onClick={search} disabled={!canSearch} size="lg">
            {t('donors.search')}
          </Button>
        </div>
      </Card>

      {revealError ? <p className="text-sm text-destructive text-red-600">{revealError}</p> : null}

      {donors.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : submitted && items.length === 0 ? (
        <EmptyState
          title={t('donors.empty')}
          hint={t('donors.emptyHint')}
          action={
            <Link
              to={`/request-blood?${new URLSearchParams({
                ...(blood ? { blood } : {}),
                ...(districtId ? { district_id: String(districtId) } : {}),
                ...(upazilaId ? { upazila_id: String(upazilaId) } : {}),
                ...(unionId ? { union_id: String(unionId) } : {})
              })}`}
            >
              <Button>{t('donors.createRequest')}</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-2">
          {items.map((d) => (
            <Card key={d.id} className="flex items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-50 text-sm font-bold text-primary">
                  {d.blood_group}
                </div>
                <Link to={`/donors/${d.id}`} className="min-w-0 flex-1 text-left">
                  <p className="flex items-center gap-1 truncate text-sm font-medium">
                    {d.name}
                    {d.is_verified ? <BadgeCheck className="h-4 w-4 shrink-0 text-green-600" aria-label={t('donors.verified')} /> : null}
                  </p>
                  <p className="truncate text-xs text-gray-500">
                    {lang === 'bn'
                      ? [d.union_bn, d.upazila_bn, d.district_bn].filter(Boolean).join(' > ')
                      : [d.union_en, d.upazila_en, d.district_en].filter(Boolean).join(' > ')}
                  </p>
                  <p className="mt-0.5 text-xs text-primary">{t('donors.details')}</p>
                </Link>
              </div>
              <div className="shrink-0 text-right">
                {revealed[d.id] ? (
                  <a
                    href={`tel:${revealed[d.id]}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-3 py-2 text-sm font-medium text-white"
                    dir="ltr"
                  >
                    <Phone className="h-4 w-4" />
                    {revealed[d.id]}
                  </a>
                ) : (
                  <Button variant="outline" onClick={() => call(d)}>
                    <Phone className="h-4 w-4" />
                    {t('donors.call')}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {items.length > 0 && items.length < (donors.data?.meta?.total ?? 0) ? (
        <div className="text-center">
          <Button variant="outline" onClick={() => setPage(page + 1)}>
            {formatNumber(page + 1, lang)}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
