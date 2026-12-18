import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw, Send, EyeOff, Smartphone, BellOff } from 'lucide-react';

import {
  useListLogQuery,
  useStatsQuery,
  useRetryMutation,
  type NotificationLogRow,
} from '@/api/notificationsAdminApi';
import { DataTable } from '@/components/DataTable';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { formatDateTime } from '@/lib/utils';

export function NotificationsAdminPage() {
  const { t } = useTranslation();
  const [days, setDays] = React.useState(7);
  const [type, setType] = React.useState('');
  const [page, setPage] = React.useState(1);

  const { data, isLoading } = useListLogQuery({ days, type: type || undefined, page, limit: 20 });
  const { data: stats } = useStatsQuery({ days });
  const [retry] = useRetryMutation();
  const [retryDone, setRetryDone] = React.useState<string | null>(null);

  const columns = [
    {
      id: 'user',
      header: t('notificationsAdmin.user'),
      cell: ({ row }: { row: { original: NotificationLogRow } }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.original.user_name ?? `#${row.original.user_id}`}</p>
          <p className="truncate text-xs text-muted-foreground">{row.original.user_phone ?? '—'}</p>
        </div>
      ),
    },
    { id: 'type', header: t('notificationsAdmin.type'), cell: ({ row }: { row: { original: NotificationLogRow } }) => row.original.type },
    {
      id: 'title',
      header: t('notificationsAdmin.title'),
      cell: ({ row }: { row: { original: NotificationLogRow } }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{row.original.title}</p>
          <p className="truncate text-xs text-muted-foreground">{row.original.body ?? '—'}</p>
        </div>
      ),
    },
    {
      id: 'read',
      header: t('notificationsAdmin.readStatus'),
      cell: ({ row }: { row: { original: NotificationLogRow } }) =>
        row.original.is_read ? t('notificationsAdmin.read') : t('notificationsAdmin.unread'),
    },
    {
      id: 'created',
      header: t('notificationsAdmin.sentAt'),
      cell: ({ row }: { row: { original: NotificationLogRow } }) => (
        <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span>
      ),
    },
    {
      id: 'actions',
      header: t('common.actionsCol'),
      cell: ({ row }: { row: { original: NotificationLogRow } }) => (
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('notificationsAdmin.retry')}
          title={t('notificationsAdmin.retry')}
          onClick={async () => {
            const res = await retry(row.original.id);
            const retried = (res as { data?: { retried?: number } })?.data?.retried ?? 0;
            setRetryDone(t('notificationsAdmin.retryResult', { count: retried }));
          }}
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('notificationsAdmin.title')}</h1>
        <div className="flex items-center gap-2">
          <Select value={String(days)} onChange={(e) => { setDays(Number(e.target.value)); setPage(1); }} className="w-36">
            <option value="1">{t('notificationsAdmin.lastDay')}</option>
            <option value="7">{t('notificationsAdmin.last7Days')}</option>
            <option value="30">{t('notificationsAdmin.last30Days')}</option>
            <option value="90">{t('notificationsAdmin.last90Days')}</option>
          </Select>
          <Input
            placeholder={t('notificationsAdmin.typeFilter')}
            value={type}
            onChange={(e) => { setType(e.target.value); setPage(1); }}
            className="w-48"
          />
        </div>
      </div>

      {retryDone ? <p className="text-sm text-green-600">{retryDone}</p> : null}

      {stats ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={Send} label={t('notificationsAdmin.sentTotal')} value={stats.sent_total} />
          <StatCard icon={EyeOff} label={t('notificationsAdmin.unreadTotal')} value={stats.unread_total} />
          <StatCard icon={Smartphone} label={t('notificationsAdmin.pushCapable')} value={stats.push_capable_users} />
          <StatCard icon={BellOff} label={t('notificationsAdmin.pushDisabled')} value={stats.push_disabled_users} />
        </div>
      ) : null}

      {stats && stats.by_type.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left">
                <th className="px-3 py-2 font-medium">{t('notificationsAdmin.type')}</th>
                <th className="px-3 py-2 font-medium">{t('notificationsAdmin.sentTotal')}</th>
                <th className="px-3 py-2 font-medium">{t('notificationsAdmin.unreadTotal')}</th>
              </tr>
            </thead>
            <tbody>
              {stats.by_type.map((row) => (
                <tr key={row.type} className="border-b last:border-0">
                  <td className="px-3 py-2">{row.type}</td>
                  <td className="px-3 py-2">{row.sent}</td>
                  <td className="px-3 py-2">{row.unread}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
        onPageChange={setPage}
        emptyTitle={t('notificationsAdmin.title')}
        getRowId={(n) => n.id}
      />
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-4">
      <Icon className="h-5 w-5 text-muted-foreground" />
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-semibold">{value}</p>
      </div>
    </div>
  );
}
