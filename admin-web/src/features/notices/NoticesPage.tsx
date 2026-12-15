import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Pin, PinOff, Plus, EyeOff, RotateCcw, Trash2, X } from 'lucide-react';

import {
  useAdminListQuery,
  useCreateMutation,
  useUpdateMutation,
  usePinMutation,
  useUnpinMutation,
  useHideMutation,
  useRestoreMutation,
  useApproveMutation,
  useRejectMutation,
  useRemoveMutation,
  useUploadImageMutation,
  type NoticeRow,
} from '@/api/noticesApi';
import { DataTable } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { PermissionGate } from '@/components/PermissionGate';
import { AreaPicker } from '@/components/AreaPicker';
import { Dialog, ReasonDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Label, Select } from '@/components/ui/input';
import { Tabs } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils';

const TITLE_MAX = 120;
const BODY_MAX = 2000;

export function NoticesPage() {
  const { t } = useTranslation();
  const [status, setStatus] = React.useState('');
  const [type, setType] = React.useState('');
  const [q, setQ] = React.useState('');
  const [page, setPage] = React.useState(1);
  const filters = {
    status: status || undefined,
    type: type || undefined,
    q: q.trim() || undefined,
    page,
    limit: 20,
  };
  const { data, isLoading } = useAdminListQuery(filters);

  const [pin] = usePinMutation();
  const [unpin] = useUnpinMutation();
  const [hide] = useHideMutation();
  const [restore] = useRestoreMutation();
  const [approve] = useApproveMutation();
  const [reject] = useRejectMutation();
  const [remove] = useRemoveMutation();
  const [rejectTarget, setRejectTarget] = React.useState<NoticeRow | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<NoticeRow | null>(null);
  const [composer, setComposer] = React.useState<{ open: boolean; notice: NoticeRow | null }>({
    open: false,
    notice: null,
  });

  const columns = [
    {
      id: 'title',
      header: t('notices.titleField'),
      cell: ({ row }: { row: { original: NoticeRow } }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">
            {row.original.is_pinned ? '📌 ' : ''}
            {row.original.title}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {row.original.body.slice(0, 80)}
          </p>
        </div>
      ),
    },
    { id: 'type', header: t('notices.type'), cell: ({ row }: { row: { original: NoticeRow } }) => t(`notices.types.${row.original.type}`) },
    { id: 'scope', header: t('notices.scope'), cell: ({ row }: { row: { original: NoticeRow } }) => t(`notices.scopes.${row.original.scope_level}`) },
    { id: 'status', header: t('common.status'), cell: ({ row }: { row: { original: NoticeRow } }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'dates',
      header: t('notices.dates'),
      cell: ({ row }: { row: { original: NoticeRow } }) => (
        <div className="whitespace-nowrap text-xs">
          <p>{formatDateTime(row.original.starts_at)}</p>
          <p className="text-muted-foreground">
            {row.original.expires_at ? formatDateTime(row.original.expires_at) : '—'}
          </p>
        </div>
      ),
    },
    {
      id: 'actions',
      header: t('common.actionsCol'),
      cell: ({ row }: { row: { original: NoticeRow } }) => {
        const n = row.original;
        return (
          <PermissionGate can="manageNotices">
            <div className="flex flex-wrap gap-1">
              {n.status === 'pending_approval' ? (
                <PermissionGate can="approveNotice">
                  <Button size="sm" onClick={() => approve(n.id)}>
                    <Check className="h-4 w-4" />
                    {t('notices.approve')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setRejectTarget(n)}>
                    <X className="h-4 w-4" />
                    {t('notices.reject')}
                  </Button>
                </PermissionGate>
              ) : null}
              {n.status === 'published' ? (
                <>
                  {n.is_pinned ? (
                    <Button size="sm" variant="outline" onClick={() => unpin(n.id)} title={t('notices.unpin')}>
                      <PinOff className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => pin(n.id)} title={t('notices.pin')}>
                      <Pin className="h-4 w-4" />
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => hide(n.id)} title={t('notices.hide')}>
                    <EyeOff className="h-4 w-4" />
                  </Button>
                </>
              ) : null}
              {n.status === 'hidden' ? (
                <Button size="sm" variant="outline" onClick={() => restore(n.id)} title={t('notices.restore')}>
                  <RotateCcw className="h-4 w-4" />
                </Button>
              ) : null}
              {n.status === 'draft' || n.status === 'rejected' ? (
                <Button size="sm" variant="outline" onClick={() => setComposer({ open: true, notice: n })}>
                  {t('common.edit')}
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDeleteTarget(n)}
                title={t('common.delete')}
              >
                <Trash2 className="h-4 w-4" />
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
        <h1 className="text-2xl font-bold">{t('notices.menu')}</h1>
        <PermissionGate can="manageNotices">
          <Button size="sm" onClick={() => setComposer({ open: true, notice: null })}>
            <Plus className="h-4 w-4" />
            {t('notices.create')}
          </Button>
        </PermissionGate>
      </div>

      <Tabs
        tabs={[
          { value: '', label: t('common.all') },
          { value: 'pending_approval', label: `${t('status.pending')} — ${t('notices.approvalInbox')}` },
          { value: 'published', label: t('status.published') },
          { value: 'draft', label: t('status.draft') },
          { value: 'rejected', label: t('status.rejected') },
          { value: 'hidden', label: t('notices.hidden') },
          { value: 'expired', label: t('notices.expired') },
        ]}
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
      />

      <div className="flex flex-wrap gap-2">
        <Input
          placeholder={t('notices.search')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className="w-56"
        />
        <Select
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
          className="w-44"
        >
          <option value="">{t('notices.type')} — {t('common.all')}</option>
          <option value="general">{t('notices.types.general')}</option>
          <option value="urgent">{t('notices.types.urgent')}</option>
          <option value="event">{t('notices.types.event')}</option>
          <option value="safety">{t('notices.types.safety')}</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        pagination={data ? { page, limit: data.limit, total: data.total } : undefined}
        onPageChange={setPage}
        emptyTitle={t('notices.menu')}
        getRowId={(n) => n.id}
      />

      <NoticeComposer
        open={composer.open}
        notice={composer.notice}
        onClose={() => setComposer({ open: false, notice: null })}
      />

      <ReasonDialog
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onSubmit={async (reason) => {
          if (rejectTarget && reason) {
            await reject({ id: rejectTarget.id, reason });
            setRejectTarget(null);
          }
        }}
        title={t('notices.reject')}
        submitLabel={t('notices.reject')}
      />

      <ReasonDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onSubmit={async (reason) => {
          if (deleteTarget) {
            await remove({ id: deleteTarget.id, reason: reason ?? undefined });
            setDeleteTarget(null);
          }
        }}
        title={t('notices.deleteTitle')}
        submitLabel={t('common.delete')}
      />
    </div>
  );
}

function NoticeComposer({
  open,
  notice,
  onClose,
}: {
  open: boolean;
  notice: NoticeRow | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [create, { isLoading: creating }] = useCreateMutation();
  const [update, { isLoading: updating }] = useUpdateMutation();
  const [uploadImage] = useUploadImageMutation();

  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [type, setType] = React.useState<NoticeRow['type']>('general');
  const [scopeLevel, setScopeLevel] = React.useState<NoticeRow['scope_level']>('district');
  const [districtId, setDistrictId] = React.useState<number | null>(null);
  const [upazilaId, setUpazilaId] = React.useState<number | null>(null);
  const [unionId, setUnionId] = React.useState<number | null>(null);
  const [imageUrl, setImageUrl] = React.useState<string | null>(null);
  const [startsAt, setStartsAt] = React.useState('');
  const [expiresAt, setExpiresAt] = React.useState('');
  const [isPinned, setIsPinned] = React.useState(false);
  const [displayMode, setDisplayMode] = React.useState<NoticeRow['display_mode']>('none');
  const [sendPush, setSendPush] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setTitle(notice?.title ?? '');
      setBody(notice?.body ?? '');
      setType(notice?.type ?? 'general');
      setScopeLevel(notice?.scope_level ?? 'district');
      setDistrictId(notice?.district_id ?? null);
      setUpazilaId(notice?.upazila_id ?? null);
      setUnionId(notice?.union_id ?? null);
      setImageUrl(notice?.image_url ?? null);
      setStartsAt(notice ? notice.starts_at.slice(0, 16) : '');
      setExpiresAt(notice?.expires_at ? notice.expires_at.slice(0, 16) : '');
      setIsPinned(!!notice?.is_pinned);
      setDisplayMode(notice?.display_mode ?? 'none');
      setSendPush(true);
      setError(null);
    }
  }, [open, notice]);

  const titleValid = title.trim().length > 0 && title.trim().length <= TITLE_MAX;
  const bodyValid = body.trim().length > 0 && body.trim().length <= BODY_MAX;
  const scopeValid =
    scopeLevel === 'national' ||
    (scopeLevel === 'district' && !!districtId) ||
    (scopeLevel === 'upazila' && !!districtId && !!upazilaId) ||
    (scopeLevel === 'union' && !!districtId && !!upazilaId && !!unionId);
  const canSubmit = titleValid && bodyValid && scopeValid;

  const submit = async (draft: boolean) => {
    setError(null);
    const payload = {
      title: title.trim(),
      body: body.trim(),
      type,
      scope_level: scopeLevel,
      district_id: scopeLevel === 'national' ? null : districtId,
      upazila_id: scopeLevel === 'upazila' || scopeLevel === 'union' ? upazilaId : null,
      union_id: scopeLevel === 'union' ? unionId : null,
      image_url: imageUrl,
      is_pinned: isPinned,
      display_mode: displayMode,
      send_push: sendPush,
      status: (draft ? 'draft' : 'published') as 'draft' | 'published',
      starts_at: startsAt ? new Date(startsAt).toISOString() : undefined,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
    };
    try {
      if (notice) {
        const { status: _status, send_push: _send_push, ...patch } = payload;
        await update({ id: notice.id, patch });
      } else {
        await create(payload);
      }
      onClose();
    } catch {
      setError(t('common.error'));
    }
  };

  const onImagePicked = async (file: File | null) => {
    if (!file) return;
    try {
      const res = await uploadImage(file).unwrap();
      setImageUrl(res.image_url);
    } catch {
      setError(t('common.error'));
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title={notice ? t('notices.edit') : t('notices.create')}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label>{t('notices.titleField')} ({title.trim().length}/{TITLE_MAX})</Label>
          <Input
            value={title}
            maxLength={TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
            aria-label={t('notices.titleField')}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t('notices.bodyField')} ({body.trim().length}/{BODY_MAX})</Label>
          <Textarea
            value={body}
            maxLength={BODY_MAX}
            rows={5}
            onChange={(e) => setBody(e.target.value)}
            aria-label={t('notices.bodyField')}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t('notices.type')}</Label>
            <Select value={type} onChange={(e) => setType(e.target.value as NoticeRow['type'])}>
              <option value="general">{t('notices.types.general')}</option>
              <option value="urgent">{t('notices.types.urgent')}</option>
              <option value="event">{t('notices.types.event')}</option>
              <option value="safety">{t('notices.types.safety')}</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{t('notices.scope')}</Label>
            <Select
              value={scopeLevel}
              onChange={(e) => {
                const v = e.target.value as NoticeRow['scope_level'];
                setScopeLevel(v);
                if (v === 'national') {
                  setDistrictId(null);
                  setUpazilaId(null);
                  setUnionId(null);
                }
              }}
            >
              <option value="national">{t('notices.scopes.national')}</option>
              <option value="district">{t('notices.scopes.district')}</option>
              <option value="upazila">{t('notices.scopes.upazila')}</option>
              <option value="union">{t('notices.scopes.union')}</option>
            </Select>
          </div>
        </div>

        {scopeLevel !== 'national' ? (
          <AreaPicker
            districtId={districtId}
            upazilaId={upazilaId}
            unionId={unionId}
            allowUnion={scopeLevel === 'union'}
            onChange={(v) => {
              setDistrictId(v.districtId);
              setUpazilaId(v.upazilaId);
              setUnionId(v.unionId);
            }}
          />
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>{t('notices.startsAt')}</Label>
            <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t('notices.expiresAt')}</Label>
            <Input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>{t('notices.image')}</Label>
          <Input type="file" accept="image/*" onChange={(e) => onImagePicked(e.target.files?.[0] ?? null)} />
          {imageUrl ? <p className="text-xs text-muted-foreground">{imageUrl}</p> : null}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
            {t('notices.pin')}
          </label>
          <div className="flex items-center gap-2 text-sm">
            <Label>{t('notices.displayMode')}</Label>
            <Select
              value={displayMode}
              onChange={(e) => setDisplayMode(e.target.value as NoticeRow['display_mode'])}
              className="w-44"
            >
              <option value="none">{t('notices.displayNone')}</option>
              <option value="banner">{t('notices.displayBanner')}</option>
              <option value="ticker">{t('notices.displayTicker')}</option>
            </Select>
          </div>
          <label className={`flex items-center gap-2 text-sm ${type !== 'urgent' ? 'opacity-50' : ''}`}>
            <input
              type="checkbox"
              checked={sendPush && type === 'urgent'}
              disabled={type !== 'urgent'}
              onChange={(e) => setSendPush(e.target.checked)}
            />
            {t('notices.sendPush')}
          </label>
        </div>

        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          <p className="mb-1 text-xs font-medium text-muted-foreground">{t('notices.preview')}</p>
          <p className="font-semibold">{title || t('notices.titleField')}</p>
          <p className="line-clamp-3 text-muted-foreground">{body}</p>
        </div>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="outline" disabled={!canSubmit || creating || updating} onClick={() => submit(true)}>
            {t('notices.saveDraft')}
          </Button>
          <Button disabled={!canSubmit || creating || updating} onClick={() => submit(false)}>
            {notice ? t('common.save') : t('notices.publish')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
