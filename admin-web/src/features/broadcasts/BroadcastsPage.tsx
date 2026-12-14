import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X, Send } from 'lucide-react';
import { useRole, useCan } from '@/app/hooks';
import {
  useListQuery,
  usePendingQuery,
  useCreateMutation,
  useApproveMutation,
  useRejectMutation,
  type BroadcastRow,
} from '@/api/broadcastsApi';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { PermissionGate } from '@/components/PermissionGate';
import { ReasonDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select, Label } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, Tabs, Table, Th, Td } from '@/components/ui/card';
import { formatDateTime, formatNumber } from '@/lib/utils';
import { BLOOD_GROUPS } from '@/lib/constants';

export function BroadcastsPage() {
  const { t, i18n } = useTranslation();
  const role = useRole();
  const canApprove = useCan('approveBroadcast');
  const [tab, setTab] = React.useState<'history' | 'compose' | 'queue'>('history');
  const [page, setPage] = React.useState(1);
  const { data, isLoading } = useListQuery({ page, limit: 20 });
  const pending = usePendingQuery(undefined, { skip: !canApprove });
  const [create] = useCreateMutation();
  const [approve] = useApproveMutation();
  const [reject] = useRejectMutation();
  const [rejectTarget, setRejectTarget] = React.useState<BroadcastRow | null>(null);

  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [bloodGroup, setBloodGroup] = React.useState('');

  const needsApproval = role !== 'super_admin';

  const send = async () => {
    if (!title.trim() || !body.trim()) return;
    await create({
      title: title.trim(),
      body: body.trim(),
      scope_type: 'auto',
      blood_group: bloodGroup || undefined,
    });
    setTitle('');
    setBody('');
    setBloodGroup('');
    setTab('history');
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('broadcasts.title')}</h1>

      <Tabs
        tabs={[
          { value: 'history', label: t('broadcasts.history') },
          { value: 'compose', label: t('broadcasts.compose') },
          ...(canApprove ? [{ value: 'queue', label: `${t('broadcasts.approvalQueue')}${pending.data?.items?.length ? ` (${pending.data.items.length})` : ''}` }] : []),
        ]}
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
      />

      {tab === 'compose' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t('broadcasts.compose')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {needsApproval ? (
                <p className="rounded bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  {t('broadcasts.needsApproval')}
                </p>
              ) : null}
              <div className="space-y-1.5">
                <Label>{t('common.name')}</Label>
                <Input maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
                <p className="text-right text-xs text-muted-foreground">{title.length}/100</p>
              </div>
              <div className="space-y-1.5">
                <Label>{t('broadcasts.preview')}</Label>
                <textarea
                  className="flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  maxLength={500}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
                <p className="text-right text-xs text-muted-foreground">{body.length}/500</p>
              </div>
              <div className="space-y-1.5">
                <Label>{t('broadcasts.bloodGroupFilter')}</Label>
                <Select value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
                  <option value="">—</option>
                  {BLOOD_GROUPS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </Select>
              </div>
              <Button onClick={send} disabled={!title.trim() || !body.trim()}>
                <Send className="h-4 w-4" />
                {t('broadcasts.send')}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('broadcasts.preview')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border p-4">
                <p className="font-semibold">{title || '—'}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{body || '—'}</p>
                {bloodGroup ? (
                  <p className="mt-2 inline-block rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                    {bloodGroup}
                  </p>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : tab === 'queue' && canApprove ? (
        <Table>
          <thead className="border-b bg-muted/50">
            <tr>
              <Th>{t('common.name')}</Th>
              <Th>{t('broadcasts.preview')}</Th>
              <Th>{t('common.actionsCol')}</Th>
            </tr>
          </thead>
          <tbody>
            {(pending.data?.items ?? []).map((b) => (
              <tr key={b.id} className="border-b">
                <Td>{b.title}</Td>
                <Td className="max-w-md truncate">{b.body}</Td>
                <Td>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => approve(b.id)}>
                      <Check className="h-4 w-4" />
                      {t('appointments.approve')}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setRejectTarget(b)}>
                      <X className="h-4 w-4" />
                      {t('appointments.reject')}
                    </Button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <DataTable
          columns={[
            { id: 'title', header: t('common.name'), cell: ({ row }) => row.original.title },
            {
              id: 'body',
              header: t('broadcasts.preview'),
              cell: ({ row }) => <span className="line-clamp-1 max-w-md">{row.original.body}</span>,
            },
            { id: 'status', header: t('common.status'), cell: ({ row }) => <StatusBadge status={row.original.status} /> },
            {
              id: 'recipients',
              header: t('broadcasts.recipients'),
              cell: ({ row }) => (row.original.recipient_count === null ? '—' : formatNumber(row.original.recipient_count, i18n.language.startsWith('bn') ? 'bn-BD' : 'en-US')),
            },
            {
              id: 'date',
              header: t('common.date'),
              cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span>,
            },
          ]}
          data={data?.items ?? []}
          loading={isLoading}
          pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
          onPageChange={setPage}
          emptyTitle={t('broadcasts.title')}
          getRowId={(b) => b.id}
        />
      )}

      <PermissionGate can="approveBroadcast">
        <ReasonDialog
          open={!!rejectTarget}
          onClose={() => setRejectTarget(null)}
          onSubmit={async (reason) => {
            if (rejectTarget && reason) {
              await reject({ id: rejectTarget.id, reason });
              setRejectTarget(null);
            }
          }}
          title={t('appointments.reject')}
          submitLabel={t('appointments.reject')}
        />
      </PermissionGate>
    </div>
  );
}
