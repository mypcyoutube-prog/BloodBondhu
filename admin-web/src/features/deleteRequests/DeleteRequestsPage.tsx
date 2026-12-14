import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X, AlertTriangle } from 'lucide-react';
import {
  useListQuery,
  useApproveMutation,
  useRejectMutation,
  type DeleteRequestRow,
} from '@/api/deleteRequestsApi';
import { useListDeletedQuery, usePurgeRequestMutation } from '@/api/requestsApi';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReasonDialog, Dialog } from '@/components/ui/dialog';
import { Tabs } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils';

export function DeleteRequestsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = React.useState<'queue' | 'trash'>('queue');
  const [page, setPage] = React.useState(1);
  const { data, isLoading } = useListQuery({ status: 'pending', page, limit: 20 });
  const trash = useListDeletedQuery({ page, limit: 20 }, { skip: tab !== 'trash' });
  const [approve] = useApproveMutation();
  const [reject] = useRejectMutation();
  const [purge] = usePurgeRequestMutation();

  const [rejectTarget, setRejectTarget] = React.useState<DeleteRequestRow | null>(null);
  const [purgeTargetId, setPurgeTargetId] = React.useState<number | null>(null);
  const [purgeText, setPurgeText] = React.useState('');

  const queueColumns = [
    { id: 'type', header: t('deleteRequests.type'), cell: ({ row }: { row: { original: DeleteRequestRow } }) => t(`common.${row.original.target_type}`, row.original.target_type) },
    { id: 'target', header: 'ID', cell: ({ row }: { row: { original: DeleteRequestRow } }) => row.original.target_id },
    { id: 'reason', header: t('common.reason'), cell: ({ row }: { row: { original: DeleteRequestRow } }) => row.original.reason },
    { id: 'by', header: t('deleteRequests.requestedBy'), cell: ({ row }: { row: { original: DeleteRequestRow } }) => row.original.requester_name ?? row.original.requested_by },
    { id: 'date', header: t('common.date'), cell: ({ row }: { row: { original: DeleteRequestRow } }) => formatDateTime(row.original.created_at) },
    {
      id: 'actions',
      header: t('common.actionsCol'),
      cell: ({ row }: { row: { original: DeleteRequestRow } }) => (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => approve(row.original.id)}>
            <Check className="h-4 w-4" />
            {t('deleteRequests.approve')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setRejectTarget(row.original)}>
            <X className="h-4 w-4" />
            {t('deleteRequests.reject')}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('deleteRequests.title')}</h1>

      <Tabs
        tabs={[
          { value: 'queue', label: t('deleteRequests.queue') },
          { value: 'trash', label: t('deleteRequests.trash') },
        ]}
        value={tab}
        onChange={(v) => { setTab(v as typeof tab); setPage(1); }}
      />

      {tab === 'queue' ? (
        <DataTable
          columns={queueColumns}
          data={data?.items ?? []}
          loading={isLoading}
          pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
          onPageChange={setPage}
          emptyTitle={t('deleteRequests.title')}
          getRowId={(r) => r.id}
        />
      ) : (
        <DataTable
          columns={[
            { id: 'blood', header: t('common.bloodGroup'), cell: ({ row }: { row: { original: { blood_group: string } } }) => row.original.blood_group },
            { id: 'hospital', header: t('requests.hospital'), cell: ({ row }: { row: { original: { hospital_name: string | null } } }) => row.original.hospital_name ?? '—' },
            { id: 'status', header: t('common.status'), cell: ({ row }: { row: { original: { status: string } } }) => <StatusBadge status={row.original.status} /> },
            { id: 'created', header: t('common.created'), cell: ({ row }: { row: { original: { created_at: string } } }) => formatDateTime(row.original.created_at) },
            {
              id: 'actions',
              header: t('common.actionsCol'),
              cell: ({ row }: { row: { original: { id: number } } }) => (
                <Button size="sm" variant="destructive" onClick={() => setPurgeTargetId(row.original.id)}>
                  <AlertTriangle className="h-4 w-4" />
                  {t('deleteRequests.purge')}
                </Button>
              ),
            },
          ]}
          data={trash.data?.items ?? []}
          loading={trash.isLoading}
          pagination={trash.data ? { page, limit: trash.data.limit, total: trash.data.total } : undefined}
          onPageChange={setPage}
          emptyTitle={t('deleteRequests.trash')}
          getRowId={(r) => r.id}
        />
      )}

      <ReasonDialog
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSubmit={async (reason) => {
          if (rejectTarget && reason) {
            await reject({ id: rejectTarget.id, reason });
            setRejectTarget(null);
          }
        }}
        title={t('deleteRequests.reject')}
        submitLabel={t('deleteRequests.reject')}
      />

      <Dialog open={!!purgeTargetId} onClose={() => { setPurgeTargetId(null); setPurgeText(''); }} title={t('deleteRequests.purge')}>
        <p className="text-sm text-muted-foreground">{t('deleteRequests.purgeConfirm')}</p>
        <Input dir="ltr" className="mt-3" placeholder="DELETE" value={purgeText} onChange={(e) => setPurgeText(e.target.value)} />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => { setPurgeTargetId(null); setPurgeText(''); }}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="destructive"
            disabled={purgeText !== 'DELETE'}
            onClick={async () => {
              if (purgeTargetId) {
                await purge(purgeTargetId);
                setPurgeTargetId(null);
                setPurgeText('');
              }
            }}
          >
            {t('deleteRequests.purge')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
