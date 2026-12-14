import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Phone, Share2 } from 'lucide-react';
import { useRequestQuery } from '@/api/publicApi';
import { useRequestContactMutation } from '@/api/authApi';
import { useSeo } from '@/lib/seo';
import { SITE_URL, PLAY_STORE_URL } from '@/lib/constants';
import { useSession } from '@/app/hooks';
import { formatDateTime, timeAgo } from '@/lib/utils';
import { Button, Card, EmptyState, Skeleton } from '@/components/ui';

export function RequestDetailPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const id = Number(useParams().id);
  const session = useSession();
  const { data: r, isLoading, isError } = useRequestQuery(id);
  const [contact] = useRequestContactMutation();
  const [phone, setPhone] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const title = r ? `${r.blood_group} — ${t('requests.title')}` : t('requests.title');
  const description = r
    ? `${r.bags} ${t('requests.bags')} · ${r.hospital_name ?? ''} · ${
        lang === 'bn'
          ? [r.upazila_bn, r.district_bn].filter(Boolean).join(', ')
          : [r.upazila_en, r.district_en].filter(Boolean).join(', ')
      }`
    : undefined;

  useSeo({
    title: `${title} — BloodBD`,
    description,
    path: `/requests/${id}`,
    ogType: 'article',
    noindex: true,
    ogImage: `${SITE_URL}/og/request-${r?.blood_group ?? 'default'}.png`,
    jsonLd: r
      ? {
          '@context': 'https://schema.org',
          '@type': 'AskAction',
          name: title,
          description
        }
      : null
  });

  const shareText = r
    ? `🩸 ${r.blood_group} — ${r.bags} ${t('requests.bags')}\n${r.hospital_name ?? ''}\n${
        lang === 'bn'
          ? [r.upazila_bn, r.district_bn].filter(Boolean).join(', ')
          : [r.upazila_en, r.district_en].filter(Boolean).join(', ')
      }\n${SITE_URL}/requests/${id}`
    : '';

  const doContact = async () => {
    setContactError(null);
    if (!session) {
      setContactError(t('requests.loginToContact'));
      return;
    }
    try {
      const res = await contact(id).unwrap();
      setPhone(res.phone);
    } catch {
      setContactError(t('common.error'));
    }
  };

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError || !r) {
    return (
      <EmptyState
        title={t('requests.notFound')}
        action={
          <Link to="/requests">
            <Button variant="outline">{t('requests.title')}</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary text-white">
            <span className="text-lg font-bold">{r.blood_group}</span>
          </div>
          <div>
            <h1 className="text-xl font-bold">{t('requests.detail')}</h1>
            <p className="text-sm text-gray-500">
              {t('requests.posted')} · {timeAgo(r.created_at, lang)}
            </p>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <dt className="text-gray-500">{t('requests.bags')}</dt>
          <dd className="font-medium">{r.bags}</dd>
          <dt className="text-gray-500">{t('requests.hospital')}</dt>
          <dd className="font-medium">{r.hospital_name ?? '—'}</dd>
          <dt className="text-gray-500">{t('requests.area')}</dt>
          <dd className="font-medium">
            {lang === 'bn'
              ? [r.union_bn, r.upazila_bn, r.district_bn].filter(Boolean).join(', ')
              : [r.union_en, r.upazila_en, r.district_en].filter(Boolean).join(', ')}
          </dd>
          <dt className="text-gray-500">{t('requests.neededBy')}</dt>
          <dd className="font-medium">{formatDateTime(r.needed_by, lang)}</dd>
        </dl>

        <div className="mt-6 flex flex-wrap gap-2">
          {phone ? (
            <a
              href={`tel:${phone}`}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-green-600 px-4 font-medium text-white"
              dir="ltr"
            >
              <Phone className="h-4 w-4" />
              {phone}
            </a>
          ) : (
            <Button onClick={doContact}>
              <Phone className="h-4 w-4" />
              {session ? t('requests.contact') : t('requests.loginToContact')}
            </Button>
          )}
          {contactError ? <p className="w-full text-sm text-red-600">{contactError}</p> : null}
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener"
          >
            <Button variant="outline">
              <Share2 className="h-4 w-4" />
              WhatsApp
            </Button>
          </a>
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${SITE_URL}/requests/${id}`)}`}
            target="_blank"
            rel="noopener"
          >
            <Button variant="outline">Facebook</Button>
          </a>
          <Button
            variant="outline"
            onClick={async () => {
              await navigator.clipboard.writeText(`${SITE_URL}/requests/${id}`);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? t('requests.copied') : t('requests.copyLink')}
          </Button>
          <a href={PLAY_STORE_URL} rel="noopener">
            <Button variant="ghost">{t('requests.openApp')}</Button>
          </a>
        </div>
      </Card>
      {!session ? (
        <p className="text-sm text-gray-500">
          <Link to="/login" className="text-primary hover:underline">
            {t('nav.login')}
          </Link>{' '}
          — {t('requests.loginToContact')}
        </p>
      ) : null}
    </div>
  );
}
