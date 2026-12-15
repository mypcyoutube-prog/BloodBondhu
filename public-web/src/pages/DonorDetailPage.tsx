import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, BadgeCheck, Phone } from 'lucide-react';
import { useDonorPublicQuery, useDonorContactMutation } from '@/api/authApi';
import { useAppConfigQuery } from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { useSession } from '@/app/hooks';
import { API_BASE_URL } from '@/lib/constants';
import { formatDate } from '@/lib/accountLabels';
import { formatNumber } from '@/lib/utils';
import { Button, Card, EmptyState, Skeleton } from '@/components/ui';

function photoSrc(url: string): string {
  if (url.startsWith('http')) return url;
  try {
    return `${new URL(API_BASE_URL).origin}${url}`;
  } catch {
    return url;
  }
}

export function DonorDetailPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const session = useSession();
  const id = Number(useParams().id);
  const donor = useDonorPublicQuery(id, { skip: !session || !Number.isFinite(id) });
  const { data: appConfig } = useAppConfigQuery(undefined, { skip: !session });
  const [contact] = useDonorContactMutation();
  const [revealError, setRevealError] = React.useState<string | null>(null);
  const [phone, setPhone] = React.useState<string | null>(null);

  useSeo({
    title: `${t('donors.detailTitle')} — BloodBD`,
    description: t('donors.detailTitle'),
    path: `/donors/${id}`,
    noindex: true
  });

  const d = donor.data;

  const area = d
    ? [
        lang === 'bn' ? d.area.union_bn : d.area.union_en,
        lang === 'bn' ? d.area.upazila_bn : d.area.upazila_en,
        lang === 'bn' ? d.area.district_bn : d.area.district_en
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  const nextEligible = React.useMemo(() => {
    if (!d?.last_donation_date) return null;
    const gapDays =
      d.gender === 'female'
        ? appConfig?.female_gap_days ?? appConfig?.donation_gap_days ?? 90
        : appConfig?.donation_gap_days ?? 90;
    const date = new Date(d.last_donation_date);
    date.setDate(date.getDate() + gapDays);
    return date.toISOString().slice(0, 10);
  }, [d?.last_donation_date, d?.gender, appConfig]);

  const call = async () => {
    setRevealError(null);
    try {
      const res = await contact(id).unwrap();
      setPhone(res.phone);
    } catch {
      setRevealError(t('common.error'));
    }
  };

  if (!session) {
    return (
      <EmptyState
        title={t('donors.loginToView')}
        action={
          <div className="flex justify-center gap-2">
            <Link to="/login">
              <Button>{t('nav.login')}</Button>
            </Link>
            <Link to="/register">
              <Button variant="outline">{t('nav.register')}</Button>
            </Link>
          </div>
        }
      />
    );
  }

  if (donor.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (donor.isError || !d) {
    return (
      <EmptyState
        title={t('donors.notFound')}
        action={
          <Link to="/donors">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4" />
              {t('donors.backToSearch')}
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <Link to="/donors" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft className="h-4 w-4" />
        {t('donors.backToSearch')}
      </Link>

      <Card className="p-5">
        <div className="flex items-center gap-4">
          {d.photo_url ? (
            <img
              src={photoSrc(d.photo_url)}
              alt={d.name}
              className="h-16 w-16 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-50 text-lg font-bold text-primary">
              {d.blood_group}
            </div>
          )}
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-lg font-semibold">
              {d.name}
              {d.is_verified ? <BadgeCheck className="h-5 w-5 shrink-0 text-green-600" aria-label={t('donors.verified')} /> : null}
            </p>
            <p className="text-sm text-gray-500">{area}</p>
          </div>
        </div>

        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-xs text-gray-500">{t('donors.bloodGroup')}</dt>
            <dd className="text-base font-bold text-red-600">{d.blood_group}</dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-xs text-gray-500">{t('donors.availability')}</dt>
            <dd>
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                  d.is_available ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'
                }`}
              >
                {d.is_available ? t('donors.availableNow') : t('donors.paused')}
              </span>
            </dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-xs text-gray-500">{t('donors.lastDonation')}</dt>
            <dd className="text-sm">{d.last_donation_date ? formatDate(d.last_donation_date, lang) : '—'}</dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-xs text-gray-500">{t('donors.nextEligible')}</dt>
            <dd className="text-sm">{nextEligible ? formatDate(nextEligible, lang) : '—'}</dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-xs text-gray-500">{t('donors.badges')}</dt>
            <dd className="text-sm">{formatNumber(d.badges, lang)}</dd>
          </div>
        </dl>

        <p className="mt-4 text-xs text-gray-400">{t('donors.privacyNote')}</p>

        {revealError ? <p className="mt-2 text-sm text-red-600">{revealError}</p> : null}

        <div className="mt-4">
          {phone ? (
            <a
              href={`tel:${phone}`}
              className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-medium text-white"
              dir="ltr"
            >
              <Phone className="h-4 w-4" />
              {phone}
            </a>
          ) : (
            <Button size="lg" onClick={call}>
              <Phone className="h-4 w-4" />
              {t('donors.call')}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
