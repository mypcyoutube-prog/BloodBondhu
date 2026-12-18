import * as React from 'react';
import { useTranslation } from 'react-i18next';
import type { ColumnDef } from '@tanstack/react-table';
import { BadgeCheck, Ban, Undo2, Trash2, Download, Eye, KeyRound, ToggleLeft, ToggleRight } from 'lucide-react';

import {
  useListUsersQuery,
  useGetUserQuery,
  useVerifyUserMutation,
  useSuspendUserMutation,
  useUnsuspendUserMutation,
  useRequestUserDeleteMutation,
  useTemporaryPasswordMutation,
  useSetAvailabilityMutation,
  type AdminUserRow,
} from '@/api/usersApi';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { PermissionGate } from '@/components/PermissionGate';
import { ConfirmDialog, ReasonDialog, Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/card';
import { maskPhone } from '@/lib/utils';
import { BLOOD_GROUPS } from '@/lib/constants';
import { exportUsersCsv } from './exportCsv';

export function UsersPage() {
  const { t, i18n } = useTranslation();
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState('');
  const [blood, setBlood] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [detailId, setDetailId] = React.useState<number | null>(null);
  const [verifyTarget, setVerifyTarget] = React.useState<AdminUserRow | null>(null);
  const [suspendTarget, setSuspendTarget] = React.useState<AdminUserRow | null>(null);
  const [unsuspendTarget, setUnsuspendTarget] = React.useState<AdminUserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<AdminUserRow | null>(null);
  const [tempPwTarget, setTempPwTarget] = React.useState<AdminUserRow | null>(null);
  const [tempPwResult, setTempPwResult] = React.useState<{ name: string; password: string } | null>(null);
  const [csvConfirm, setCsvConfirm] = React.useState(false);

  const { data, isLoading } = useListUsersQuery({
    q: q || undefined,
    blood_group: blood || undefined,
    status: status || undefined,
    page,
    limit: 20,
  });

  const [verify] = useVerifyUserMutation();
  const [suspend] = useSuspendUserMutation();
  const [unsuspend] = useUnsuspendUserMutation();
  const [requestDelete] = useRequestUserDeleteMutation();
  const [tempPassword] = useTemporaryPasswordMutation();
  const [setAvailability] = useSetAvailabilityMutation();

  const columns: ColumnDef<AdminUserRow, unknown>[] = [
    { id: 'name', header: t('common.name'), cell: ({ row }) => row.original.name },
    { id: 'blood', header: t('common.bloodGroup'), cell: ({ row }) => row.original.blood_group },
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
    {
      id: 'verified',
      header: t('users.verified'),
      cell: ({ row }) => (row.original.is_verified ? <BadgeCheck className="h-4 w-4 text-green-600" /> : '—'),
    },
    { id: 'status', header: t('common.status'), cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'actions',
      header: t('common.actionsCol'),
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" aria-label={t('common.view')} onClick={() => setDetailId(u.id)}>
              <Eye className="h-4 w-4" />
            </Button>
            {!u.is_verified ? (
              <PermissionGate can="verifyUser">
                <Button variant="ghost" size="icon" aria-label={t('users.verify')} onClick={() => setVerifyTarget(u)}>
                  <BadgeCheck className="h-4 w-4" />
                </Button>
              </PermissionGate>
            ) : null}
            {u.status === 'active' ? (
              <PermissionGate can="suspendUser">
                <Button variant="ghost" size="icon" aria-label={t('users.suspend')} onClick={() => setSuspendTarget(u)}>
                  <Ban className="h-4 w-4 text-amber-600" />
                </Button>
              </PermissionGate>
            ) : null}
            {u.status === 'suspended' ? (
              <PermissionGate can="suspendUser">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('users.unsuspend')}
                  onClick={() => setUnsuspendTarget(u)}
                >
                  <Undo2 className="h-4 w-4" />
                </Button>
              </PermissionGate>
            ) : null}
            <PermissionGate can="requestDelete">
              <Button variant="ghost" size="icon" aria-label={t('users.requestRemoval')} onClick={() => setDeleteTarget(u)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </PermissionGate>
            <PermissionGate can="overrideAvailability">
              <Button
                variant="ghost"
                size="icon"
                aria-label={u.is_available ? t('users.makeUnavailable') : t('users.makeAvailable')}
                title={u.is_available ? t('users.makeUnavailable') : t('users.makeAvailable')}
                onClick={() => setAvailability({ id: u.id, is_available: !u.is_available })}
              >
                {u.is_available ? (
                  <ToggleRight className="h-4 w-4 text-green-600" />
                ) : (
                  <ToggleLeft className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            </PermissionGate>
            <PermissionGate can="resetUserPassword">
              <Button variant="ghost" size="icon" aria-label={t('users.temporaryPassword')} onClick={() => setTempPwTarget(u)}>
                <KeyRound className="h-4 w-4 text-blue-600" />
              </Button>
            </PermissionGate>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('users.title')}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder={t('common.search')}
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            className="w-48"
          />
          <Select value={blood} onChange={(e) => setBlood(e.target.value)} className="w-32">
            <option value="">{t('common.all')}</option>
            {BLOOD_GROUPS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-36">
            <option value="">{t('common.all')}</option>
            <option value="active">{t('status.active')}</option>
            <option value="suspended">{t('status.suspended')}</option>
          </Select>
          <PermissionGate can="exportUsersCsv">
            <Button variant="outline" size="sm" onClick={() => setCsvConfirm(true)}>
              <Download className="h-4 w-4" />
              {t('users.exportCsv')}
            </Button>
          </PermissionGate>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
        onPageChange={setPage}
        emptyTitle={t('users.title')}
        getRowId={(u) => u.id}
      />

      <ConfirmDialog
        open={!!verifyTarget}
        onClose={() => setVerifyTarget(null)}
        onConfirm={async () => {
          if (verifyTarget) {
            await verify(verifyTarget.id);
            setVerifyTarget(null);
          }
        }}
        title={t('users.verify')}
        message={verifyTarget?.name ?? ''}
        confirmLabel={t('users.verify')}
      />

      <ReasonDialog
        open={!!suspendTarget}
        onClose={() => setSuspendTarget(null)}
        onSubmit={async (reason) => {
          if (suspendTarget && reason) {
            await suspend({ id: suspendTarget.id, reason });
            setSuspendTarget(null);
          }
        }}
        title={t('users.suspend')}
        submitLabel={t('users.suspend')}
      />

      <ConfirmDialog
        open={!!unsuspendTarget}
        onClose={() => setUnsuspendTarget(null)}
        onConfirm={async () => {
          if (unsuspendTarget) {
            await unsuspend(unsuspendTarget.id);
            setUnsuspendTarget(null);
          }
        }}
        title={t('users.unsuspend')}
        message={unsuspendTarget?.name ?? ''}
        confirmLabel={t('users.unsuspend')}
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
        title={t('users.requestRemoval')}
        message={t('appointments.pendingNote')}
        submitLabel={t('common.submit')}
      />

      <ConfirmDialog
        open={csvConfirm}
        onClose={() => setCsvConfirm(false)}
        onConfirm={async () => {
          setCsvConfirm(false);
          await exportUsersCsv({ blood_group: blood || undefined, status: status || undefined });
        }}
        title={t('users.exportCsv')}
        message={t('users.exportPrivacy')}
        confirmLabel={t('users.exportCsv')}
      />

      <ConfirmDialog
        open={!!tempPwTarget}
        onClose={() => setTempPwTarget(null)}
        onConfirm={async () => {
          if (tempPwTarget) {
            const res = await tempPassword(tempPwTarget.id).unwrap();
            setTempPwTarget(null);
            setTempPwResult({ name: res.name, password: res.temporary_password });
          }
        }}
        title={t('users.temporaryPassword')}
        message={t('users.temporaryPasswordConfirm', { name: tempPwTarget?.name ?? '' })}
        confirmLabel={t('users.temporaryPassword')}
      />

      <Dialog
        open={!!tempPwResult}
        onClose={() => setTempPwResult(null)}
        title={t('users.temporaryPasswordReady')}
      >
        {tempPwResult ? (
          <div className="space-y-3 text-sm">
            <p>{t('users.temporaryPasswordFor', { name: tempPwResult.name })}</p>
            <p className="rounded bg-muted px-3 py-2 font-mono text-base" dir="ltr">{tempPwResult.password}</p>
            <p className="text-xs text-destructive">{t('users.temporaryPasswordOnce')}</p>
          </div>
        ) : null}
      </Dialog>

      <UserDetailDrawer id={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}

function UserDetailDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { t } = useTranslation();
  const [revealed, setRevealed] = React.useState(false);
  React.useEffect(() => setRevealed(false), [id]);
  const { data, isLoading } = useGetUserQuery(id ?? 0, { skip: !id });
  if (!id) return null;
  return (
    <Dialog open onClose={onClose} title={t('users.detail')}>
      {isLoading || !data ? (
        <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
      ) : (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-muted-foreground">{t('common.name')}</dt>
            <dd>{data.name}</dd>
            <dt className="text-muted-foreground">{t('common.phone')}</dt>
            <dd className="flex items-center gap-2">
              {revealed ? (
                <span dir="ltr">{data.phone ?? '—'}</span>
              ) : (
                <>
                  <span dir="ltr">{maskPhone(data.phone)}</span>
                  <Button size="sm" variant="outline" onClick={() => setRevealed(true)}>
                    {t('common.reveal')}
                  </Button>
                </>
              )}
            </dd>
            <dt className="text-muted-foreground">{t('common.email')}</dt>
            <dd dir="ltr">{data.email ?? '—'}</dd>
            <dt className="text-muted-foreground">{t('common.bloodGroup')}</dt>
            <dd>{data.blood_group}</dd>
            <dt className="text-muted-foreground">{t('users.donations')}</dt>
            <dd>{data.donation_count}</dd>
            <dt className="text-muted-foreground">{t('users.roles')}</dt>
            <dd>
              <div className="flex flex-wrap gap-1">
                {data.active_roles.length === 0
                  ? '—'
                  : data.active_roles.map((r) => (
                      <Badge key={r.id}>{t(`role.${r.role}`, r.role)}</Badge>
                    ))}
              </div>
            </dd>
            <dt className="text-muted-foreground">{t('common.status')}</dt>
            <dd><StatusBadge status={data.status} /></dd>
          </dl>
          {revealed ? <p className="text-xs text-muted-foreground">{t('users.privacyNote')}</p> : null}
        </div>
      )}
    </Dialog>
  );
}
