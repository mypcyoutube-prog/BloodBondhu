import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2, Pin, PinOff, Search, UserRoundCheck, Upload } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';

import {
  useListBannersQuery,
  useCreateBannerMutation,
  useUpdateBannerMutation,
  useDeleteBannerMutation,
  useUploadBannerImageMutation,
  useListFeaturedQuery,
  usePinFeaturedMutation,
  useUnpinFeaturedMutation,
  type BannerRow,
} from '@/api/homeContentApi';
import { useListUsersQuery } from '@/api/usersApi';
import { DataTable } from '@/components/DataTable';
import { PermissionGate } from '@/components/PermissionGate';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Tabs } from '@/components/ui/card';
import { useSession } from '@/app/hooks';

interface BannerFormState {
  id: number | null;
  title_bn: string;
  title_en: string;
  subtitle_bn: string;
  subtitle_en: string;
  cta_label_bn: string;
  cta_label_en: string;
  image_url: string;
  link_url: string;
  sort_order: string;
  is_active: boolean;
}

const EMPTY_BANNER: BannerFormState = {
  id: null,
  title_bn: '',
  title_en: '',
  subtitle_bn: '',
  subtitle_en: '',
  cta_label_bn: '',
  cta_label_en: '',
  image_url: '',
  link_url: '',
  sort_order: '0',
  is_active: true,
};

export function HomeContentPage() {
  const { t, i18n } = useTranslation();
  const bn = i18n.language.startsWith('bn');
  const [tab, setTab] = React.useState('banners');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('homeContent.title')}</h1>
      </div>
      <Tabs
        tabs={[
          { value: 'banners', label: t('homeContent.bannersTab') },
          { value: 'featured', label: t('homeContent.featuredTab') },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'banners' ? <BannersPanel bn={bn} /> : <FeaturedPanel bn={bn} />}
    </div>
  );
}

function BannersPanel({ bn }: { bn: boolean }) {
  const { t } = useTranslation();
  const { data, isLoading } = useListBannersQuery({ include_inactive: true });
  const [createBanner] = useCreateBannerMutation();
  const [updateBanner] = useUpdateBannerMutation();
  const [deleteBanner] = useDeleteBannerMutation();
  const [uploadImage] = useUploadBannerImageMutation();
  const [form, setForm] = React.useState<BannerFormState | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<BannerRow | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const openCreate = () => setForm({ ...EMPTY_BANNER });
  const openEdit = (b: BannerRow) =>
    setForm({
      id: b.id,
      title_bn: b.title_bn,
      title_en: b.title_en,
      subtitle_bn: b.subtitle_bn ?? '',
      subtitle_en: b.subtitle_en ?? '',
      cta_label_bn: b.cta_label_bn ?? '',
      cta_label_en: b.cta_label_en ?? '',
      image_url: b.image_url ?? '',
      link_url: b.link_url ?? '',
      sort_order: String(b.sort_order),
      is_active: b.is_active === 1,
    });

  const save = async () => {
    if (!form) return;
    setError(null);
    if (!form.title_bn.trim() || !form.title_en.trim()) {
      setError(t('homeContent.titleRequired'));
      return;
    }
    const payload = {
      title_bn: form.title_bn.trim(),
      title_en: form.title_en.trim(),
      subtitle_bn: form.subtitle_bn.trim() || null,
      subtitle_en: form.subtitle_en.trim() || null,
      cta_label_bn: form.cta_label_bn.trim() || null,
      cta_label_en: form.cta_label_en.trim() || null,
      image_url: form.image_url.trim() || null,
      link_url: form.link_url.trim() || null,
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active,
    };
    try {
      if (form.id) await updateBanner({ id: form.id, patch: payload }).unwrap();
      else await createBanner(payload).unwrap();
      setForm(null);
    } catch (e) {
      setError((e as { data?: { message?: string } })?.data?.message ?? t('common.error'));
    }
  };

  const columns = [
    {
      id: 'title',
      header: t('homeContent.bannerTitle'),
      cell: ({ row }: { row: { original: BannerRow } }) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{bn ? row.original.title_bn : row.original.title_en}</p>
          <p className="truncate text-xs text-muted-foreground">
            {(bn ? row.original.subtitle_bn : row.original.subtitle_en) ?? '—'}
          </p>
        </div>
      ),
    },
    { id: 'link', header: t('homeContent.link'), cell: ({ row }: { row: { original: BannerRow } }) => row.original.link_url ?? '—' },
    { id: 'order', header: t('homeContent.sortOrder'), cell: ({ row }: { row: { original: BannerRow } }) => row.original.sort_order },
    {
      id: 'active',
      header: t('common.status'),
      cell: ({ row }: { row: { original: BannerRow } }) =>
        row.original.is_active ? t('status.active') : t('homeContent.inactive'),
    },
    {
      id: 'actions',
      header: t('common.actionsCol'),
      cell: ({ row }: { row: { original: BannerRow } }) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" aria-label={t('common.edit')} onClick={() => openEdit(row.original)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" aria-label={t('common.delete')} onClick={() => setDeleteTarget(row.original)}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          {t('homeContent.addBanner')}
        </Button>
      </div>
      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={isLoading}
        emptyTitle={t('homeContent.bannersTab')}
        getRowId={(b) => b.id}
      />

      <Dialog open={!!form} onClose={() => setForm(null)} title={form?.id ? t('homeContent.editBanner') : t('homeContent.addBanner')} wide>
        {form ? (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="hc-title-bn">{t('homeContent.titleBn')}</Label>
                <Input id="hc-title-bn" value={form.title_bn} onChange={(e) => setForm({ ...form, title_bn: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hc-title-en">{t('homeContent.titleEn')}</Label>
                <Input id="hc-title-en" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hc-sub-bn">{t('homeContent.subtitleBn')}</Label>
                <Input id="hc-sub-bn" value={form.subtitle_bn} onChange={(e) => setForm({ ...form, subtitle_bn: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hc-sub-en">{t('homeContent.subtitleEn')}</Label>
                <Input id="hc-sub-en" value={form.subtitle_en} onChange={(e) => setForm({ ...form, subtitle_en: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hc-cta-bn">{t('homeContent.ctaBn')}</Label>
                <Input id="hc-cta-bn" value={form.cta_label_bn} onChange={(e) => setForm({ ...form, cta_label_bn: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hc-cta-en">{t('homeContent.ctaEn')}</Label>
                <Input id="hc-cta-en" value={form.cta_label_en} onChange={(e) => setForm({ ...form, cta_label_en: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hc-image">{t('homeContent.imageUrl')}</Label>
                <Input id="hc-image" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-primary hover:underline">
                  <Upload className="h-3.5 w-3.5" />
                  {t('homeContent.uploadImage')}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const res = await uploadImage(file).unwrap();
                        setForm((f) => (f ? { ...f, image_url: res.image_url } : f));
                      } catch {
                        setError(t('common.error'));
                      }
                    }}
                  />
                </label>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hc-link">{t('homeContent.link')}</Label>
                <Input id="hc-link" value={form.link_url} onChange={(e) => setForm({ ...form, link_url: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hc-order">{t('homeContent.sortOrder')}</Label>
                <Input id="hc-order" type="number" min={0} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 self-end text-sm">
                <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                {t('homeContent.active')}
              </label>
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setForm(null)}>{t('common.cancel')}</Button>
              <Button onClick={save}>{t('common.save')}</Button>
            </div>
          </div>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteBanner(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        title={t('homeContent.deleteBanner')}
        message={deleteTarget ? (bn ? deleteTarget.title_bn : deleteTarget.title_en) : ''}
        confirmLabel={t('common.delete')}
      />
    </div>
  );
}

function FeaturedPanel({ bn }: { bn: boolean }) {
  const { t } = useTranslation();
  const session = useSession();
  const isOwner = (session?.roles ?? []).some((r) => r.role === 'owner' && r.status === 'active');
  const { data, isLoading } = useListFeaturedQuery(undefined, { skip: !isOwner });
  const [pinFeatured] = usePinFeaturedMutation();
  const [unpinFeatured] = useUnpinFeaturedMutation();
  const [pinOpen, setPinOpen] = React.useState(false);
  const [q, setQ] = React.useState('');
  const [debouncedQ, setDebouncedQ] = React.useState('');
  const [userId, setUserId] = React.useState('');
  const [sortOrder, setSortOrder] = React.useState('0');
  const [error, setError] = React.useState<string | null>(null);
  const [unpinTarget, setUnpinTarget] = React.useState<number | null>(null);

  React.useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);

  const { data: userMatches } = useListUsersQuery(
    { q: debouncedQ || undefined, is_verified: 1, limit: 5 },
    { skip: !pinOpen || !debouncedQ }
  );

  const submitPin = async () => {
    setError(null);
    const uid = Number(userId);
    if (!uid) {
      setError(t('homeContent.userIdRequired'));
      return;
    }
    try {
      await pinFeatured({ user_id: uid, sort_order: Number(sortOrder) || 0 }).unwrap();
      setPinOpen(false);
      setUserId('');
      setSortOrder('0');
    } catch (e) {
      setError((e as { data?: { message?: string } })?.data?.message ?? t('common.error'));
    }
  };

  const columns = [
    { id: 'name', header: t('common.name'), cell: ({ row }: { row: { original: { name: string; id: number } } }) => row.original.name },
    { id: 'blood', header: t('common.bloodGroup'), cell: ({ row }: { row: { original: { blood_group: string } } }) => row.original.blood_group },
    {
      id: 'area',
      header: t('common.area'),
      cell: ({ row }: { row: { original: { district_name_bn: string | null; district_name_en: string | null; upazila_name_bn: string | null; upazila_name_en: string | null } } }) => {
        const r = row.original;
        return bn ? [r.upazila_name_bn, r.district_name_bn].filter(Boolean).join(', ') || '—' : [r.upazila_name_en, r.district_name_en].filter(Boolean).join(', ') || '—';
      },
    },
    { id: 'order', header: t('homeContent.sortOrder'), cell: ({ row }: { row: { original: { sort_order: number } } }) => row.original.sort_order },
    {
      id: 'actions',
      header: t('common.actionsCol'),
      cell: ({ row }: { row: { original: { id: number } } }) => (
        <Button variant="ghost" size="icon" aria-label={t('homeContent.unpin')} onClick={() => setUnpinTarget(row.original.id)}>
          <PinOff className="h-4 w-4 text-destructive" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <PermissionGate can="manageHomeContent">
          <Button onClick={() => setPinOpen(true)}>
            <Pin className="h-4 w-4" />
            {t('homeContent.pinDonor')}
          </Button>
        </PermissionGate>
      </div>
      <DataTable
        columns={columns as ColumnDef<{ id: number; name: string }, unknown>[]}
        data={data?.items ?? []}
        loading={isLoading}
        emptyTitle={t('homeContent.featuredTab')}
        getRowId={(d: { id: number }) => d.id}
      />

      <Dialog open={pinOpen} onClose={() => setPinOpen(false)} title={t('homeContent.pinDonor')}>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="hc-pin-user">{t('homeContent.searchVerifiedDonor')}</Label>
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input id="hc-pin-user" className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} />
            </div>
            {(userMatches?.items ?? []).length > 0 ? (
              <div className="space-y-1 rounded-md border p-2">
                {(userMatches?.items ?? []).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-muted"
                    onClick={() => setUserId(String(u.id))}
                  >
                    <UserRoundCheck className="h-4 w-4 text-green-600" />
                    <span className="font-medium">{u.name}</span>
                    <span className="text-muted-foreground">#{u.id} · {u.blood_group}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="hc-pin-id">{t('homeContent.userId')}</Label>
              <Input id="hc-pin-id" type="number" min={1} value={userId} onChange={(e) => setUserId(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hc-pin-order">{t('homeContent.sortOrder')}</Label>
              <Input id="hc-pin-order" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{t('homeContent.pinNote')}</p>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPinOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={submitPin}>{t('homeContent.pin')}</Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={unpinTarget !== null}
        onClose={() => setUnpinTarget(null)}
        onConfirm={async () => {
          if (unpinTarget !== null) {
            await unpinFeatured(unpinTarget);
            setUnpinTarget(null);
          }
        }}
        title={t('homeContent.unpin')}
        message={String(unpinTarget ?? '')}
        confirmLabel={t('homeContent.unpin')}
      />
    </div>
  );
}
