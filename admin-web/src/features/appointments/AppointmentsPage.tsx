import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, X, UserPlus, Inbox } from 'lucide-react';
import { useRole, useCan } from '@/app/hooks';
import {
  useListAssignmentsQuery,
  usePendingAssignmentsQuery,
  useApproveMutation,
  useRejectMutation,
  useRemoveMutation,
  useProposeMutation,
  useLazySearchCandidatesQuery,
  type AssignmentRow,
} from '@/api/appointmentsApi';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { PermissionGate } from '@/components/PermissionGate';
import { Dialog, ReasonDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select, Label } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, Tabs, Badge } from '@/components/ui/card';
import { AreaPicker } from '@/components/AreaPicker';
import { formatDateTime } from '@/lib/utils';

export function AppointmentsPage() {
  const { t, i18n } = useTranslation();
  const canApprove = useCan('approveAssignments');
  const [tab, setTab] = React.useState<'active' | 'pending' | 'rejected' | 'removed'>('active');
  const [page, setPage] = React.useState(1);
  const [proposeOpen, setProposeOpen] = React.useState(false);
  const [removeTarget, setRemoveTarget] = React.useState<AssignmentRow | null>(null);

  const { data, isLoading } = useListAssignmentsQuery({ status: tab, page, limit: 20 });
  const pending = usePendingAssignmentsQuery(undefined, { skip: !canApprove });
  const [approve] = useApproveMutation();
  const [reject] = useRejectMutation();
  const [remove] = useRemoveMutation();
  const [bulkChecked, setBulkChecked] = React.useState<Set<number>>(new Set());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('appointments.title')}</h1>
        <PermissionGate can="proposeAssignment">
          <Button size="sm" onClick={() => setProposeOpen(true)}>
            <UserPlus className="h-4 w-4" />
            {t('appointments.propose')}
          </Button>
        </PermissionGate>
      </div>

      {canApprove && (pending.data?.items ?? []).length > 0 ? (
        <Card className="border-amber-300">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Inbox className="h-5 w-5 text-amber-600" />
              {t('appointments.pendingInbox')} ({pending.data?.items.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(pending.data?.items ?? []).map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label={t('appointments.approve')}
                    checked={bulkChecked.has(a.id)}
                    onChange={(e) => {
                      const next = new Set(bulkChecked);
                      if (e.target.checked) next.add(a.id);
                      else next.delete(a.id);
                      setBulkChecked(next);
                    }}
                  />
                  <span>
                    <strong>{a.candidate_name ?? a.user_id}</strong> — {t(`role.${a.role}`, a.role)}
                    {a.proposer_name ? (
                      <span className="text-muted-foreground"> · {t('appointments.proposedBy')}: {a.proposer_name}</span>
                    ) : null}
                  </span>
                </label>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => approve(a.id)}>
                    <Check className="h-4 w-4" />
                    {t('appointments.approve')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => reject({ id: a.id, reason: '-' })}>
                    <X className="h-4 w-4" />
                    {t('appointments.reject')}
                  </Button>
                </div>
              </div>
            ))}
            {bulkChecked.size > 0 ? (
              <Button
                onClick={async () => {
                  for (const id of bulkChecked) await approve(id);
                  setBulkChecked(new Set());
                }}
              >
                <Check className="h-4 w-4" />
                {t('appointments.bulkApprove')} ({bulkChecked.size})
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Tabs
        tabs={[
          { value: 'active', label: t('status.active') },
          { value: 'pending', label: t('status.pending') },
          { value: 'rejected', label: t('status.rejected') },
          { value: 'removed', label: t('status.removed') },
        ]}
        value={tab}
        onChange={(v) => { setTab(v as typeof tab); setPage(1); }}
      />

      <DataTable
        columns={[
          {
            id: 'candidate',
            header: t('appointments.candidate'),
            cell: ({ row }) => row.original.candidate_name ?? row.original.user_id,
          },
          {
            id: 'role',
            header: t('appointments.role'),
            cell: ({ row }) => <Badge>{t(`role.${row.original.role}`, row.original.role)}</Badge>,
          },
          {
            id: 'area',
            header: t('common.area'),
            cell: ({ row }) => {
              const a = row.original;
              return i18n.language.startsWith('bn')
                ? [a.union_bn, a.upazila_bn, a.district_bn].filter(Boolean).join(', ') || a.scope_type
                : [a.union_en, a.upazila_en, a.district_en].filter(Boolean).join(', ') || a.scope_type;
            },
          },
          { id: 'status', header: t('common.status'), cell: ({ row }) => <StatusBadge status={row.original.status} /> },
          {
            id: 'created',
            header: t('common.created'),
            cell: ({ row }) => <span className="whitespace-nowrap">{formatDateTime(row.original.created_at)}</span>,
          },
          {
            id: 'actions',
            header: t('common.actionsCol'),
            cell: ({ row }) => {
              const a = row.original;
              if (a.status !== 'active') return null;
              return (
                <PermissionGate can="approveAssignments" fallback={
                  <PermissionGate can="proposeAssignment">
                    <Button size="sm" variant="outline" onClick={() => setRemoveTarget(a)}>
                      {t('appointments.remove')}
                    </Button>
                  </PermissionGate>
                }>
                  <Button size="sm" variant="outline" onClick={() => setRemoveTarget(a)}>
                    {t('appointments.remove')}
                  </Button>
                </PermissionGate>
              );
            },
          },
        ]}
        data={data?.items ?? []}
        loading={isLoading}
        pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
        onPageChange={setPage}
        emptyTitle={t('appointments.empty')}
        getRowId={(a) => a.id}
      />

      <ProposeDialog open={proposeOpen} onClose={() => setProposeOpen(false)} />

      <ReasonDialog
        open={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        onSubmit={async (reason) => {
          if (removeTarget && reason) {
            await remove({ id: removeTarget.id, reason });
            setRemoveTarget(null);
          }
        }}
        title={t('appointments.remove')}
        message={t('appointments.pendingNote')}
        submitLabel={t('appointments.remove')}
      />
    </div>
  );
}

const PROPOSABLE: Record<string, { role: string; labelKey: string }[]> = {
  super_admin: [
    { role: 'district_leader', labelKey: 'role.district_leader' },
    { role: 'district_assistant', labelKey: 'role.district_assistant' },
    { role: 'upazila_mod', labelKey: 'role.upazila_mod' },
    { role: 'union_mod', labelKey: 'role.union_mod' },
  ],
  district_leader: [
    { role: 'district_assistant', labelKey: 'role.district_assistant' },
    { role: 'upazila_mod', labelKey: 'role.upazila_mod' },
  ],
  upazila_mod: [{ role: 'union_mod', labelKey: 'role.union_mod' }],
  district_assistant: [],
  union_mod: [],
};

function ProposeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const role = useRole();
  const [q, setQ] = React.useState('');
  const [candidates, setCandidates] = React.useState<{ id: number; name: string }[]>([]);
  const [search, { isLoading: searching }] = useLazySearchCandidatesQuery();
  const [propose, { isLoading: proposing }] = useProposeMutation();
  const [userId, setUserId] = React.useState<number | null>(null);
  const [newRole, setNewRole] = React.useState('');
  const [districtId, setDistrictId] = React.useState<number | null>(null);
  const [upazilaId, setUpazilaId] = React.useState<number | null>(null);
  const [unionId, setUnionId] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setQ('');
      setCandidates([]);
      setUserId(null);
      setNewRole('');
      setError(null);
    }
  }, [open]);

  const options = PROPOSABLE[role ?? ''] ?? [];

  const submit = async () => {
    setError(null);
    if (!userId || !newRole) return;
    const scope_type =
      newRole === 'district_leader' || newRole === 'district_assistant'
        ? 'district'
        : newRole === 'upazila_mod'
          ? 'upazila'
          : 'union';
    const scope_id = scope_type === 'district' ? districtId : scope_type === 'upazila' ? upazilaId : unionId;
    if (!scope_id) {
      setError(t('common.select'));
      return;
    }
    try {
      await propose({ user_id: userId, role: newRole, scope_type, scope_id }).unwrap();
      onClose();
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title={t('appointments.propose')}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>{t('appointments.searchCandidate')}</Label>
          <div className="flex gap-2">
            <Input value={q} onChange={(e) => setQ(e.target.value)} />
            <Button
              variant="outline"
              disabled={q.trim().length < 3 || searching}
              onClick={async () => {
                const res = await search({ q: q.trim(), limit: 10 });
                if (res.data) setCandidates(res.data.items);
              }}
            >
              {t('common.search')}
            </Button>
          </div>
        </div>
        {candidates.length > 0 ? (
          <div className="space-y-1.5">
            <Label>{t('appointments.candidate')}</Label>
            <Select value={userId ?? ''} onChange={(e) => setUserId(Number(e.target.value))}>
              <option value="">—</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
        <div className="space-y-1.5">
          <Label>{t('appointments.role')}</Label>
          <Select value={newRole} onChange={(e) => setNewRole(e.target.value)}>
            <option value="">—</option>
            {options.map((o) => (
              <option key={o.role} value={o.role}>
                {t(o.labelKey)}
              </option>
            ))}
          </Select>
        </div>
        {newRole ? (
          <AreaPicker
            districtId={districtId}
            upazilaId={upazilaId}
            unionId={unionId}
            allowUnion={newRole === 'union_mod'}
            onChange={(v) => {
              setDistrictId(v.districtId);
              setUpazilaId(v.upazilaId);
              setUnionId(v.unionId);
            }}
          />
        ) : null}
        <p className="text-xs text-muted-foreground">{t('appointments.pendingNote')}</p>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={proposing || !userId || !newRole}>
            {t('common.submit')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
