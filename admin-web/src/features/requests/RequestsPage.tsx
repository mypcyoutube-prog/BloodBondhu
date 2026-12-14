import * as React from 'react';
import { useTranslation } from 'react-i18next';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, EyeOff, Trash2, AlertTriangle } from 'lucide-react';

import {
  useListRequestsQuery,
  useHideRequestMutation,
  useRestoreRequestMutation,
  useRequestDeleteMutation,
  usePurgeRequestMutation,
  useGetRequestQuery,
  type AdminRequest,
} from '@/api/requestsApi';
import { auditApi } from '@/api/auditApi';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { PermissionGate } from '@/components/PermissionGate';
import { ReasonDialog, ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, Input } from '@/components/ui/input';
import { Table, Th, Td } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils';
import { BLOOD_GROUPS } from '@/lib/constants';

export function RequestsPage() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = React.useState(1);
  const [status, setStatus] = React.useState('active');
  const [blood, setBlood] = React.useState('');
  const [attention, setAttention] = React.useState(false);
  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(new Set());

  const filters: Record<string, unknown> = { page, limit: 20, status };
  if (blood) filters.blood_group = blood;
  if (attention) {
    filters.reported = 1;
    filters.status = undefined;
  }

  const { data, isLoading } = useListRequestsQuery(filters);
  const [hide] = useHideRequestMutation();
  const [restore] = useRestoreRequestMutation();
  const [requestDelete] = useRequestDeleteMutation();
  const [purge] = usePurgeRequestMutation();

  const [hideTarget, setHideTarget] = React.useState<AdminRequest | null>(null);
  const [bulkHideOpen, setBulkHideOpen] = React.useState(false);
  const [restoreTarget, setRestoreTarget] = React.useState<AdminRequest | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<AdminRequest | null>(null);
  const [purgeTarget, setPurgeTarget] = React.useState<AdminRequest | null>(null);
  const [purgeText, setPurgeText] = React.useState('');
  const [detailId, setDetailId] = React.useState<number | null>(null);

  const actions: ColumnDef<AdminRequest, unknown>[] = [
    {
      id: 'actions',
      header: t('common.actionsCol'),
      cell: ({ row }) => {
        const r = row.original;
        return (
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" aria-label={t('common.view')} onClick={() => setDetailId(r.id)}>
              <Eye className="h-4 w-4" />
            </Button>
            {r.status === 'active' ? (
              <PermissionGate can="hideRequest">
                <Button variant="ghost" size="icon" aria-label={t('requests.hide')} onClick={() => setHideTarget(r)}>
                  <EyeOff className="h-4 w-4" />
                </Button>
              </PermissionGate>
            ) : null}
            {r.status === 'hidden' ? (
              <PermissionGate can="restoreRequest">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('requests.restore')}
                  onClick={() => setRestoreTarget(r)}
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </PermissionGate>
            ) : null}
            <PermissionGate can="requestDelete">
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('requests.requestDelete')}
                onClick={() => setDeleteTarget(r)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </PermissionGate>
            <PermissionGate can="purgeRequest">
              {r.status === 'deleted' ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('requests.purge')}
                  onClick={() => setPurgeTarget(r)}
                >
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                </Button>
              ) : null}
            </PermissionGate>
          </div>
        );
      },
    },
  ];

  const columns: ColumnDef<AdminRequest, unknown>[] = [
    { id: 'blood', header: t('common.bloodGroup'), cell: ({ row }) => <strong>{row.original.blood_group}</strong> },
    { id: 'bags', header: t('requests.bags'), cell: ({ row }) => row.original.bags },
    {
      id: 'hospital',
      header: t('requests.hospital'),
      cell: ({ row }) => row.original.hospital_name ?? '—',
    },
    {
      id: 'area',
      header: t('common.area'),
      cell: ({ row }) => {
        const r = row.original;
        return i18n.language.startsWith('bn')
          ? [r.union_bn, r.upazila_bn, r.district_bn].filter(Boolean).join(', ') || '—'
          : [r.union_en, r.upazila_en, r.district_en].filter(Boolean).join(', ') || '—';
      },
    },
    { id: 'status', header: t('common.status'), cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'flags',
      header: '',
      cell: ({ row }) => (
        <div className="flex gap-1">
          {row.original.is_urgent ? (
            <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-700">
              {t('requests.urgent')}
            </span>
          ) : null}
          {row.original.reported ? (
            <span className="rounded bg-rose-100 px-1.5 py-0.5 text-xs font-semibold text-rose-700">
              {t('requests.reportedCount')}
            </span>
          ) : null}
          {row.original.escalated_level ? (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-700">
              {t('requests.escalated')}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      id: 'created',
      header: t('common.created'),
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span>,
    },
    ...actions,
  ];

  const doHide = async (r: AdminRequest, reason: string) => {
    if (!reason) return;
    await hide({ id: r.id, reason });
    setHideTarget(null);
  };

  const doBulkHide = async (reason: string) => {
    if (!reason) return;
    for (const id of selectedIds) {
      await hide({ id, reason });
    }
    setSelectedIds(new Set());
    setBulkHideOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('requests.title')}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-40">
            <option value="active">{t('status.active')}</option>
            <option value="hidden">{t('status.hidden')}</option>
            <option value="delete_requested">{t('status.delete_requested')}</option>
            <option value="fulfilled">{t('status.fulfilled')}</option>
            <option value="closed">{t('status.closed')}</option>
          </Select>
          <Select value={blood} onChange={(e) => { setBlood(e.target.value); setPage(1); }} className="w-32">
            <option value="">{t('common.all')}</option>
            {BLOOD_GROUPS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </Select>
          <Button
            variant={attention ? 'default' : 'outline'}
            size="sm"
            onClick={() => { setAttention(!attention); setPage(1); }}
          >
            <AlertTriangle className="h-4 w-4" />
            {t('requests.needsAttention')}
          </Button>
          {selectedIds.size > 0 ? (
            <Button size="sm" onClick={() => setBulkHideOpen(true)}>
              {t('common.bulkHide')} ({selectedIds.size} {t('common.selected')})
            </Button>
          ) : null}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
        onPageChange={setPage}
        emptyTitle={t('requests.title')}
        enableSelection
        selectedIds={selectedIds}
        onSelectedIdsChange={setSelectedIds}
        getRowId={(r) => r.id}
      />

      <ReasonDialog
        open={!!hideTarget}
        onClose={() => setHideTarget(null)}
        onSubmit={(reason) => hideTarget && doHide(hideTarget, reason)}
        title={t('requests.hide')}
        submitLabel={t('requests.hide')}
      />

      <ReasonDialog
        open={bulkHideOpen}
        onClose={() => setBulkHideOpen(false)}
        onSubmit={doBulkHide}
        title={`${t('common.bulkHide')} (${selectedIds.size})`}
        submitLabel={t('requests.hide')}
      />

      <ConfirmDialog
        open={!!restoreTarget}
        onClose={() => setRestoreTarget(null)}
        onConfirm={async () => {
          if (restoreTarget) {
            await restore(restoreTarget.id);
            setRestoreTarget(null);
          }
        }}
        title={t('requests.restore')}
        message={`${t('requests.restore')}?`}
        confirmLabel={t('requests.restore')}
      />

      <ReasonDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onSubmit={async (reason) => {
          if (deleteTarget && reason) {
            await requestDelete({ id: deleteTarget.id, reason });
            setDeleteTarget(null);
          }
        }}
        title={t('requests.requestDelete')}
        message={t('auth.noAccessHint')}
        submitLabel={t('common.submit')}
      />

      <Dialog open={!!purgeTarget} onClose={() => setPurgeTarget(null)} title={t('requests.purge')}>
        <p className="text-sm text-muted-foreground">
          {t('requests.purgeWarning')} <strong>DELETE</strong>
        </p>
        <Input className="mt-3" value={purgeText} onChange={(e) => setPurgeText(e.target.value)} />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setPurgeTarget(null)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="destructive"
            disabled={purgeText !== 'DELETE'}
            onClick={async () => {
              if (purgeTarget) {
                await purge(purgeTarget.id);
                setPurgeTarget(null);
                setPurgeText('');
              }
            }}
          >
            {t('requests.purge')}
          </Button>
        </div>
      </Dialog>

      <RequestDetailDrawer id={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}

function RequestDetailDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { data } = useGetRequestQuery(id ?? 0, { skip: !id });
  const audit = auditApi.useListQuery({ target_type: 'blood_request', limit: 20 }, { skip: !id });
  if (!id) return null;
  const r = data;
  return (
    <Dialog open onClose={onClose} title={t('requests.detail')} wide>
      {r ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl font-bold text-primary">{r.blood_group}</span>
            <StatusBadge status={r.status} />
            {r.is_urgent ? (
              <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                {t('requests.urgent')}
              </span>
            ) : null}
          </div>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-muted-foreground">{t('requests.owner')}</dt>
            <dd>{r.owner_name ?? r.owner_id}</dd>
            <dt className="text-muted-foreground">{t('requests.bags')}</dt>
            <dd>{r.bags}</dd>
            <dt className="text-muted-foreground">{t('requests.hospital')}</dt>
            <dd>{r.hospital_name ?? '—'}</dd>
            <dt className="text-muted-foreground">{t('requests.neededBy')}</dt>
            <dd>{formatDateTime(r.needed_by)}</dd>
            <dt className="text-muted-foreground">{t('common.area')}</dt>
            <dd>
              {i18n.language.startsWith('bn')
                ? [r.union_bn, r.upazila_bn, r.district_bn].filter(Boolean).join(', ')
                : [r.union_en, r.upazila_en, r.district_en].filter(Boolean).join(', ')}
            </dd>
          </dl>
          {r.note ? <p className="rounded bg-muted p-3 text-sm">{r.note}</p> : null}
          <div>
            <h3 className="mb-2 text-sm font-semibold">{t('nav.auditLogs')}</h3>
            <Table>
              <thead className="border-b bg-muted/50">
                <tr>
                  <Th>{t('auditLogs.action')}</Th>
                  <Th>{t('common.date')}</Th>
                </tr>
              </thead>
              <tbody>
                {(audit.data?.items ?? []).map((a) => (
                  <tr key={a.id} className="border-b">
                    <Td>{a.action}</Td>
                    <Td>{formatDateTime(a.created_at)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
      )}
    </Dialog>
  );
}
