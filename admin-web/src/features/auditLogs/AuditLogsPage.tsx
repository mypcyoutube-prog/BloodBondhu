import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { useCan } from '@/app/hooks';
import { useListQuery, exportAuditCsv, type AuditLogRow } from '@/api/auditApi';
import { DataTable } from '@/components/DataTable';
import { Button } from '@/components/ui/button';
import { Input, Select, Label } from '@/components/ui/input';
import { Dialog } from '@/components/ui/dialog';
import { formatDateTime } from '@/lib/utils';

export function AuditLogsPage() {
  const { t } = useTranslation();
  const canExport = useCan('exportCsv');
  const [page, setPage] = React.useState(1);
  const [action, setAction] = React.useState('');
  const [targetType, setTargetType] = React.useState('');
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [detail, setDetail] = React.useState<AuditLogRow | null>(null);

  const { data, isLoading } = useListQuery({
    action: action || undefined,
    target_type: targetType || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    limit: 20,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('auditLogs.title')}</h1>
        {canExport ? (
          <Button size="sm" variant="outline" onClick={() => exportAuditCsv()}>
            <Download className="h-4 w-4" />
            {t('auditLogs.exportCsv')}
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label>{t('auditLogs.action')}</Label>
          <Input value={action} onChange={(e) => setAction(e.target.value)} className="w-40" />
        </div>
        <div className="space-y-1.5">
          <Label>{t('reports.target')}</Label>
          <Select value={targetType} onChange={(e) => setTargetType(e.target.value)} className="w-40">
            <option value="">{t('common.all')}</option>
            <option value="blood_request">blood_request</option>
            <option value="user">user</option>
            <option value="assignment">assignment</option>
            <option value="broadcast">broadcast</option>
            <option value="hospital">hospital</option>
            <option value="event">event</option>
            <option value="settings">settings</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>{t('auditLogs.from')}</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
        </div>
        <div className="space-y-1.5">
          <Label>{t('auditLogs.to')}</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
        </div>
      </div>

      <DataTable
        columns={[
          {
            id: 'actor',
            header: t('auditLogs.actor'),
            cell: ({ row }) => row.original.actor_name ?? row.original.actor_type,
          },
          { id: 'action', header: t('auditLogs.action'), cell: ({ row }) => row.original.action },
          {
            id: 'target',
            header: t('auditLogs.target'),
            cell: ({ row }) =>
              row.original.target_type ? `${row.original.target_type} #${row.original.target_id}` : '—',
          },
          {
            id: 'date',
            header: t('common.date'),
            cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span>,
          },
          {
            id: 'actions',
            header: t('common.actionsCol'),
            cell: ({ row }) => (
              <Button size="sm" variant="outline" onClick={() => setDetail(row.original)}>
                {t('auditLogs.details')}
              </Button>
            ),
          },
        ]}
        data={data?.items ?? []}
        loading={isLoading}
        pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
        onPageChange={setPage}
        emptyTitle={t('auditLogs.title')}
        getRowId={(r) => r.id}
      />

      <Dialog open={!!detail} onClose={() => setDetail(null)} title={t('auditLogs.details')}>
        <pre className="max-h-96 overflow-auto rounded bg-muted p-3 text-xs" dir="ltr">
          {detail ? JSON.stringify({ ...detail, details: detail.details ? safeParse(detail.details) : null }, null, 2) : ''}
        </pre>
      </Dialog>
    </div>
  );
}

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
}
