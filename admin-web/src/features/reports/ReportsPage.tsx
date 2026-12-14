import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { useListQuery, useReviewMutation, type ReportRow } from '@/api/reportsApi';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/input';
import { Select } from '@/components/ui/input';
import { Input } from '@/components/ui/input';
import { Tabs } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils';

export function ReportsPage() {
  const { t } = useTranslation();
  const [status, setStatus] = React.useState('pending');
  const [page, setPage] = React.useState(1);
  const { data, isLoading } = useListQuery({ status, page, limit: 20 });
  const [review] = useReviewMutation();
  const [reviewTarget, setReviewTarget] = React.useState<ReportRow | null>(null);
  const [action, setAction] = React.useState('dismiss');
  const [note, setNote] = React.useState('');

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('reports.title')}</h1>

      <Tabs
        tabs={[
          { value: 'pending', label: t('status.pending') },
          { value: 'reviewed', label: t('status.reviewed') },
          { value: 'dismissed', label: t('status.dismissed') },
        ]}
        value={status}
        onChange={(v) => { setStatus(v); setPage(1); }}
      />

      <DataTable
        columns={[
          {
            id: 'target',
            header: t('reports.target'),
            cell: ({ row }) => (
              <span>
                {t(`common.${row.original.target_type}`, row.original.target_type)} #{row.original.target_id}
              </span>
            ),
          },
          { id: 'reason', header: t('common.reason'), cell: ({ row }) => row.original.reason },
          {
            id: 'reporter',
            header: t('reports.reporter'),
            cell: ({ row }) => row.original.reporter_name ?? row.original.reporter_id,
          },
          { id: 'status', header: t('common.status'), cell: ({ row }) => <StatusBadge status={row.original.status} /> },
          {
            id: 'date',
            header: t('common.date'),
            cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span>,
          },
          {
            id: 'actions',
            header: t('common.actionsCol'),
            cell: ({ row }) =>
              row.original.status === 'pending' ? (
                <Button size="sm" onClick={() => { setReviewTarget(row.original); setAction('dismiss'); setNote(''); }}>
                  {t('reports.review')}
                </Button>
              ) : null,
          },
        ]}
        data={data?.items ?? []}
        loading={isLoading}
        pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
        onPageChange={setPage}
        emptyTitle={t('reports.title')}
        getRowId={(r) => r.id}
      />

      <Dialog open={!!reviewTarget} onClose={() => setReviewTarget(null)} title={t('reports.review')}>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t('reports.review')}</Label>
            <Select value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="dismiss">{t('reports.dismiss')}</option>
              <option value="hide_request">{t('reports.hideRequest')}</option>
              <option value="suspend_user">{t('reports.suspendUser')}</option>
              <option value="escalate">{t('reports.escalate')}</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t('reports.note')}</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={async () => {
                if (reviewTarget) {
                  await review({ id: reviewTarget.id, action, note: note || undefined });
                  setReviewTarget(null);
                }
              }}
            >
              {t('common.submit')}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
