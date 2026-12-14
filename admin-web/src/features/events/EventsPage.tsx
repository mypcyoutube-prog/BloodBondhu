import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X, Plus, CalendarDays } from 'lucide-react';

import {
  useAdminListQuery,
  useCreateMutation,
  useApproveMutation,
  useRejectMutation,
  type EventRow,
} from '@/api/eventsApi';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { PermissionGate } from '@/components/PermissionGate';
import { Dialog, ReasonDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Label } from '@/components/ui/input';
import { Tabs } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils';
import { AreaPicker } from '@/components/AreaPicker';

export function EventsPage() {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = React.useState('');
  const [page, setPage] = React.useState(1);
  const { data, isLoading } = useAdminListQuery({ status: status || undefined, page, limit: 20 });
  const [approve] = useApproveMutation();
  const [reject] = useRejectMutation();
  const [rejectTarget, setRejectTarget] = React.useState<EventRow | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);

  const columns = [
    { id: 'title', header: t('common.name'), cell: ({ row }: { row: { original: EventRow } }) => row.original.title },
    {
      id: 'area',
      header: t('common.area'),
      cell: ({ row }: { row: { original: EventRow } }) =>
        i18n.language.startsWith('bn')
          ? [row.original.union_bn, row.original.upazila_bn, row.original.district_bn].filter(Boolean).join(', ') || '—'
          : [row.original.union_en, row.original.upazila_en, row.original.district_en].filter(Boolean).join(', ') || '—',
    },
    {
      id: 'starts',
      header: t('events.startsAt'),
      cell: ({ row }: { row: { original: EventRow } }) => (
        <span className="whitespace-nowrap">{formatDateTime(row.original.starts_at)}</span>
      ),
    },
    { id: 'status', header: t('common.status'), cell: ({ row }: { row: { original: EventRow } }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'actions',
      header: t('common.actionsCol'),
      cell: ({ row }: { row: { original: EventRow } }) => {
        const e = row.original;
        if (e.status !== 'pending') return null;
        return (
          <PermissionGate can="approveEvent">
            <div className="flex gap-2">
              <Button size="sm" onClick={() => approve(e.id)}>
                <Check className="h-4 w-4" />
                {t('events.approve')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setRejectTarget(e)}>
                <X className="h-4 w-4" />
                {t('events.reject')}
              </Button>
            </div>
          </PermissionGate>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('events.title')}</h1>
        <div className="flex gap-2">
          <PermissionGate can="createEvent">
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              {t('events.create')}
            </Button>
          </PermissionGate>
        </div>
      </div>

      <Tabs
        tabs={[
          { value: '', label: t('common.all') },
          { value: 'pending', label: t('status.pending') },
          { value: 'approved', label: t('status.approved') },
          { value: 'rejected', label: t('status.rejected') },
        ]}
        value={status}
        onChange={(v) => { setStatus(v); setPage(1); }}
      />

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
        onPageChange={setPage}
        emptyTitle={t('events.title')}
        getRowId={(e) => e.id}
      />

      <p className="text-xs text-muted-foreground">{t('events.noEditNote')}</p>

      <CreateEventDialog open={createOpen} onClose={() => setCreateOpen(false)} />

      <ReasonDialog
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSubmit={async (reason) => {
          if (rejectTarget && reason) {
            await reject({ id: rejectTarget.id, reason });
            setRejectTarget(null);
          }
        }}
        title={t('events.reject')}
        submitLabel={t('events.reject')}
      />
    </div>
  );
}

function CreateEventDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [create, { isLoading }] = useCreateMutation();
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [venue, setVenue] = React.useState('');
  const [startsAt, setStartsAt] = React.useState('');
  const [districtId, setDistrictId] = React.useState<number | null>(null);
  const [upazilaId, setUpazilaId] = React.useState<number | null>(null);
  const [unionId, setUnionId] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (open) {
      setTitle('');
      setDescription('');
      setVenue('');
      setStartsAt('');
    }
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} title={t('events.create')}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>{t('common.name')}</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>{t('events.venue')}</Label>
          <Input value={venue} onChange={(e) => setVenue(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>{t('events.startsAt')}</Label>
          <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        </div>
        <AreaPicker
          districtId={districtId}
          upazilaId={upazilaId}
          unionId={unionId}
          onChange={(v) => {
            setDistrictId(v.districtId);
            setUpazilaId(v.upazilaId);
            setUnionId(v.unionId);
          }}
        />
        <div className="space-y-1.5">
          <Label>{t('broadcasts.preview')}</Label>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            disabled={isLoading || !title.trim() || !startsAt}
            onClick={async () => {
              await create({
                title: title.trim(),
                venue: venue || undefined,
                description: description || undefined,
                starts_at: new Date(startsAt).toISOString(),
                district_id: districtId ?? undefined,
                upazila_id: upazilaId ?? undefined,
                union_id: unionId ?? undefined,
              });
              onClose();
            }}
          >
            <CalendarDays className="h-4 w-4" />
            {t('common.submit')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
