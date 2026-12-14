import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { useMeQuery, useMyRequestsQuery, useMyDonationsQuery, useMyNotificationsQuery } from '@/api/authApi';
import { useSeo } from '@/lib/seo';
import { formatDate, formatDateTime, ROLE_TITLES_BN_LABELS } from '@/lib/accountLabels';
import { Card, EmptyState, Skeleton } from '@/components/ui';
import { useSession } from '@/app/hooks';
import * as React from 'react';

export function AccountPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const session = useSession();
  const me = useMeQuery(undefined, { skip: !session });
  const requests = useMyRequestsQuery({ limit: 10 }, { skip: !session });
  const donations = useMyDonationsQuery({ limit: 10 }, { skip: !session });
  const notifications = useMyNotificationsQuery({ limit: 10 }, { skip: !session });
  const [tab, setTab] = React.useState<'requests' | 'donations' | 'notifications'>('requests');

  useSeo({ title: `${t('account.title')} — BloodBD`, path: '/account', noindex: true });

  if (!session) return <Navigate to="/login" replace />;

  const user = me.data?.user;
  const activeRole = (me.data?.roles ?? []).find((r) => r.status === 'active');

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">{t('account.title')}</h1>

      <Card className="p-5">
        {me.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : user ? (
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-lg font-bold text-white">
              {user.blood_group}
            </div>
            <div>
              <p className="font-semibold">{user.name}</p>
              <p className="text-sm text-gray-500">
                {lang === 'bn'
                  ? [user.union_bn, user.upazila_bn, user.district_bn].filter(Boolean).join(', ')
                  : t('account.area')}
              </p>
              {activeRole ? (
                <p className="mt-0.5 text-xs font-medium text-primary">
                  {ROLE_TITLES_BN_LABELS[activeRole.role] ?? activeRole.role}
                </p>
              ) : null}
              {user.last_donation_date ? (
                <p className="text-xs text-gray-400">
                  {t('account.lastDonation')}: {formatDate(user.last_donation_date, lang)}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </Card>

      <div className="flex gap-1 rounded-lg bg-gray-100 p-1" role="tablist">
        {(
          [
            ['requests', t('account.myRequests')],
            ['donations', t('account.myDonations')],
            ['notifications', t('account.notifications')]
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            role="tab"
            aria-selected={tab === v}
            onClick={() => setTab(v)}
            className={`flex-1 rounded-md px-3 py-2 text-sm font-medium ${
              tab === v ? 'bg-white shadow-sm' : 'text-gray-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'requests' ? (
        (requests.data?.items ?? []).length === 0 ? (
          <EmptyState title={t('account.empty')} />
        ) : (
          <div className="space-y-2">
            {(requests.data?.items ?? []).map((r) => (
              <Card key={r.id} className="flex items-center justify-between p-3 text-sm">
                <span className="font-medium">{r.blood_group} · {r.bags} {t('requests.bags')}</span>
                <span className="text-gray-500">{formatDateTime(r.created_at, lang)}</span>
              </Card>
            ))}
          </div>
        )
      ) : null}

      {tab === 'donations' ? (
        (donations.data?.items ?? []).length === 0 ? (
          <EmptyState title={t('account.empty')} />
        ) : (
          <div className="space-y-2">
            {(donations.data?.items ?? []).map((d) => (
              <Card key={d.id} className="p-3 text-sm">
                {formatDate(d.donated_at, lang)}
              </Card>
            ))}
          </div>
        )
      ) : null}

      {tab === 'notifications' ? (
        (notifications.data?.items ?? []).length === 0 ? (
          <EmptyState title={t('account.empty')} />
        ) : (
          <div className="space-y-2">
            {(notifications.data?.items ?? []).map((n) => (
              <Card key={n.id} className={`p-3 text-sm ${n.is_read ? '' : 'border-primary-100 bg-primary-50/40'}`}>
                <p className="font-medium">{n.title}</p>
                <p className="text-gray-500">{n.body}</p>
                <p className="mt-1 text-xs text-gray-400">{formatDateTime(n.created_at, lang)}</p>
              </Card>
            ))}
          </div>
        )
      ) : null}
    </div>
  );
}
