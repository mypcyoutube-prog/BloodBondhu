import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Upload, PowerOff } from 'lucide-react';
import { useCan } from '@/app/hooks';
import {
  useListQuery,
  useCreateMutation,
  useUpdateMutation,
  useDeactivateMutation,
  type HospitalRow,
} from '@/api/hospitalsApi';
import { DataTable } from '@/components/DataTable';
import { PermissionGate } from '@/components/PermissionGate';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select, Label } from '@/components/ui/input';
import { formatNumber, safeUrl } from '@/lib/utils';

interface CsvRow {
  name: string;
  type: string;
  phone?: string;
  map_link?: string;
  district_id: number;
  upazila_id?: number;
}

export function HospitalsPage() {
  const { t, i18n } = useTranslation();
  const canManage = useCan('manageHospitals');
  const [page, setPage] = React.useState(1);
  const [type, setType] = React.useState('');
  const [q, setQ] = React.useState('');
  const { data, isLoading } = useListQuery({
    type: type || undefined,
    q: q || undefined,
    page,
    limit: 20,
  });
  const [create] = useCreateMutation();
  const [update] = useUpdateMutation();
  const [deactivate] = useDeactivateMutation();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<HospitalRow | null>(null);
  const [deactivateTarget, setDeactivateTarget] = React.useState<HospitalRow | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);


  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('hospitals.title')}</h1>
        {canManage ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              {t('hospitals.importCsv')}
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              {t('hospitals.add')}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <Input placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} className="w-48" />
        <Select value={type} onChange={(e) => setType(e.target.value)} className="w-40">
          <option value="">{t('common.all')}</option>
          <option value="hospital">{t('hospitals.hospital')}</option>
          <option value="blood_bank">{t('hospitals.blood_bank')}</option>
          <option value="diagnostic">{t('hospitals.diagnostic')}</option>
        </Select>
      </div>

      <DataTable
        columns={[
          { id: 'name', header: t('common.name'), cell: ({ row }) => row.original.name },
          {
            id: 'type',
            header: t('hospitals.type'),
            cell: ({ row }) => t(`hospitals.${row.original.type}`, row.original.type),
          },
          {
            id: 'area',
            header: t('common.area'),
            cell: ({ row }) =>
              i18n.language.startsWith('bn')
                ? [row.original.upazila_bn, row.original.district_bn].filter(Boolean).join(', ')
                : [row.original.upazila_en, row.original.district_en].filter(Boolean).join(', '),
          },
          {
            id: 'phone',
            header: t('common.phone'),
            cell: ({ row }) => {
              const link = row.original.phone ? `tel:${row.original.phone}` : null;
              return link ? (
                <a href={safeUrl(link) ?? undefined} className="text-primary hover:underline" dir="ltr">
                  {row.original.phone}
                </a>
              ) : (
                '—'
              );
            },
          },
          {
            id: 'actions',
            header: t('common.actionsCol'),
            cell: ({ row }) => {
              const h = row.original;
              if (!canManage) return null;
              return (
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" onClick={() => setEditTarget(h)}>
                    {t('common.edit')}
                  </Button>
                  <PermissionGate can="deleteHospital">
                    <Button size="sm" variant="ghost" onClick={() => setDeactivateTarget(h)}>
                      <PowerOff className="h-4 w-4 text-destructive" />
                    </Button>
                  </PermissionGate>
                </div>
              );
            },
          },
        ]}
        data={data?.items ?? []}
        loading={isLoading}
        pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
        onPageChange={setPage}
        emptyTitle={t('hospitals.title')}
        getRowId={(h) => h.id}
      />

      <HospitalFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={async (input) => {
          await create(input);
          setCreateOpen(false);
        }}
      />

      <HospitalFormDialog
        open={!!editTarget}
        initial={editTarget ?? undefined}
        onClose={() => setEditTarget(null)}
        onSubmit={async (input) => {
          if (editTarget) {
            await update({ id: editTarget.id, patch: input });
            setEditTarget(null);
          }
        }}
      />

      <CsvImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImport={async (rows) => {
        for (const row of rows) {
          await create(row);
        }
        setImportOpen(false);
      }} />

      <ConfirmDialog
        open={!!deactivateTarget}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={async () => {
          if (deactivateTarget) {
            await deactivate(deactivateTarget.id);
            setDeactivateTarget(null);
          }
        }}
        title={t('hospitals.deactivate')}
        message={deactivateTarget?.name ?? ''}
        confirmLabel={t('hospitals.deactivate')}
        destructive
      />
    </div>
  );
}

function HospitalFormDialog({
  open,
  initial,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial?: HospitalRow;
  onClose: () => void;
  onSubmit: (input: {
    name: string;
    type: string;
    phone?: string;
    map_link?: string;
    district_id: number;
    upazila_id?: number;
  }) => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = React.useState('');
  const [type, setType] = React.useState('hospital');
  const [phone, setPhone] = React.useState('');
  const [mapLink, setMapLink] = React.useState('');
  const [districtId, setDistrictId] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (open) {
      setName(initial?.name ?? '');
      setType(initial?.type ?? 'hospital');
      setPhone(initial?.phone ?? '');
      setMapLink(initial?.map_link ?? '');
      setDistrictId(initial?.district_id ?? null);
    }
  }, [open, initial]);

  return (
    <Dialog open={open} onClose={onClose} title={initial ? t('common.edit') : t('hospitals.add')}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>{t('common.name')}</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>{t('hospitals.type')}</Label>
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="hospital">{t('hospitals.hospital')}</option>
            <option value="blood_bank">{t('hospitals.blood_bank')}</option>
            <option value="diagnostic">{t('hospitals.diagnostic')}</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>{t('common.phone')}</Label>
          <Input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>{t('hospitals.mapLink')}</Label>
          <Input dir="ltr" value={mapLink} onChange={(e) => setMapLink(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>{t('area.district')} ID</Label>
          <Input
            dir="ltr"
            type="number"
            value={districtId ?? ''}
            onChange={(e) => setDistrictId(e.target.value ? Number(e.target.value) : null)}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            disabled={!name.trim() || !districtId}
            onClick={() =>
              onSubmit({
                name: name.trim(),
                type,
                phone: phone || undefined,
                map_link: safeUrl(mapLink) ?? undefined,
                district_id: districtId!,
              })
            }
          >
            {t('common.save')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function CsvImportDialog({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (rows: CsvRow[]) => void;
}) {
  const { t } = useTranslation();
  const [raw, setRaw] = React.useState('');
  const rows: CsvRow[] = React.useMemo(() => {
    return raw
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('name'))
      .map((l) => {
        const [name, type, phone, map_link, district_id, upazila_id] = l.split(',').map((s) => s.trim());
        return {
          name,
          type: type || 'hospital',
          phone: phone || undefined,
          map_link: map_link || undefined,
          district_id: Number(district_id),
          upazila_id: upazila_id ? Number(upazila_id) : undefined,
        };
      })
      .filter((r) => r.name && r.district_id);
  }, [raw]);

  return (
    <Dialog open={open} onClose={onClose} title={t('hospitals.importCsv')} wide>
      <p className="text-xs text-muted-foreground" dir="ltr">
        name,type,phone,map_link,district_id,upazila_id
      </p>
      <textarea
        className="mt-2 flex min-h-[150px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        dir="ltr"
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
      />
      {rows.length > 0 ? (
        <p className="mt-2 text-sm">
          {t('hospitals.importPreview')}: {formatNumber(rows.length, 'en-US')}
        </p>
      ) : null}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button disabled={rows.length === 0} onClick={() => onImport(rows)}>
          {t('hospitals.importStart')}
        </Button>
      </div>
    </Dialog>
  );
}
