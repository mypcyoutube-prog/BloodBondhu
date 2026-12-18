import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { BadgeCheck, Pencil, Phone } from 'lucide-react';
import {
  useMeQuery,
  useUpdateProfileMutation,
  useUpdateAvailabilityMutation,
  useMyRequestsQuery,
  useMyDonationsQuery,
  useMyNotificationsQuery,
  useUnreadNotificationsCountQuery,
  useDeactivateAccountMutation,
  useMarkAllNotificationsReadMutation
} from '@/api/authApi';
import { useAppConfigQuery, useDistrictsQuery, useUpazilasQuery, useUnionsQuery } from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { errCode, errMessage } from '@/api/baseApi';
import { API_BASE_URL } from '@/lib/constants';
import { formatDate, formatDateTime, ROLE_TITLES_BN_LABELS } from '@/lib/accountLabels';
import { locName, sortByName } from '@/lib/locations';
import { Button, Card, EmptyState, Input, Label, Select, Skeleton } from '@/components/ui';
import { useSession } from '@/app/hooks';
import { clearSession } from '@/lib/auth-store';
import * as React from 'react';

function photoSrc(url: string): string {
  if (url.startsWith('http')) return url;
  try {
    return `${new URL(API_BASE_URL).origin}${url}`;
  } catch {
    return url;
  }
}

export function AccountPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const session = useSession();
  const me = useMeQuery(undefined, { skip: !session });
  const requests = useMyRequestsQuery({ limit: 10 }, { skip: !session });
  const donations = useMyDonationsQuery({ limit: 10 }, { skip: !session });
  const notifications = useMyNotificationsQuery({ limit: 10 }, { skip: !session });
  const [markAllRead] = useMarkAllNotificationsReadMutation();
  const unreadCount = useUnreadNotificationsCountQuery(undefined, { skip: !session });
  const { data: appConfig } = useAppConfigQuery(undefined, { skip: !session });
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [tab, setTab] = React.useState<'requests' | 'donations' | 'notifications' | 'settings'>(
    initialTab === 'notifications' || initialTab === 'settings' ? initialTab : 'requests'
  );
  const switchTab = (v: 'requests' | 'donations' | 'notifications' | 'settings') => {
    setTab(v);
    setSearchParams(v === 'requests' ? {} : { tab: v }, { replace: true });
  };
  const [editing, setEditing] = React.useState(false);

  useSeo({ title: `${t('account.title')} — BloodBD`, path: '/account', noindex: true });

  if (!session) return <Navigate to="/login" replace />;

  const user = me.data;
  const activeRole = (me.data?.roles ?? []).find((r) => r.status === 'active');
  const isAvailable = user ? user.is_available === true || user.is_available === 1 : false;
  const isVerified = user ? user.is_verified === true || user.is_verified === 1 : false;
  const areaBn = [user?.union_bn, user?.upazila_bn, user?.district_bn].filter(Boolean).join(', ');
  const areaEn = [user?.union_en, user?.upazila_en, user?.district_en].filter(Boolean).join(', ');
  const age = user?.birth_date
    ? Math.floor((Date.now() - new Date(user.birth_date).getTime()) / (365.25 * 24 * 3600 * 1000))
    : null;
  const nextEligible = React.useMemo(() => {
    if (!user?.last_donation_date) return null;
    const gapDays =
      user.gender === 'female' ? appConfig?.female_gap_days ?? appConfig?.donation_gap_days ?? 90 : appConfig?.donation_gap_days ?? 90;
    const d = new Date(user.last_donation_date);
    d.setDate(d.getDate() + gapDays);
    return d.toISOString().slice(0, 10);
  }, [user?.last_donation_date, user?.gender, appConfig]);

  const rows: [string, React.ReactNode][] = user
    ? [
        [t('auth.bloodGroup'), <span key="bg" className="font-bold text-red-600">{user.blood_group}</span>],
        [t('auth.gender'), t(`auth.${user.gender === 'female' ? 'female' : user.gender === 'other' ? 'other' : 'male'}`)],
        [
          t('auth.birthDate'),
          `${formatDate(user.birth_date, lang)}${age !== null && age >= 0 ? ` · ${age} ${t('account.yearsOld')}` : ''}`
        ],
        [t('account.phone'), <span key="ph" dir="ltr" className="flex items-center gap-1"><Phone size={13} />{user.phone}</span>],
        [t('account.area'), lang === 'bn' ? areaBn || '—' : areaEn || areaBn || '—'],
        [t('account.village'), user.address_line || '—'],
        [t('account.weight'), user.weight_kg ? `${user.weight_kg} ${t('account.kg')}` : '—'],
        [t('account.lastDonation'), user.last_donation_date ? formatDate(user.last_donation_date, lang) : '—'],
        [t('account.nextEligible'), nextEligible ? formatDate(nextEligible, lang) : '—'],
        [
          t('account.availability'),
          <span
            key="av"
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${isAvailable ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}
          >
            {isAvailable ? t('account.availableNow') : t('account.paused')}
          </span>
        ],
        [
          t('account.verification'),
          <span key="vf" className={`inline-flex items-center gap-1 text-xs font-medium ${isVerified ? 'text-green-700' : 'text-gray-500'}`}>
            {isVerified ? <BadgeCheck size={14} /> : null}
            {isVerified ? t('account.verified') : t('account.notVerified')}
          </span>
        ]
      ]
    : [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">{t('account.title')}</h1>

      <Card className="p-5">
        {me.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              {user.photo_url ? (
                <img
                  src={photoSrc(user.photo_url)}
                  alt={user.name}
                  className="h-16 w-16 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-lg font-bold text-white">
                  {user.blood_group}
                </div>
              )}
              <div className="min-w-0">
                <p className="flex items-center gap-1 font-semibold">
                  <span className="truncate">{user.name}</span>
                  {isVerified ? <BadgeCheck size={16} className="shrink-0 text-green-600" /> : null}
                </p>
                <p className="truncate text-sm text-gray-500">{lang === 'bn' ? areaBn || t('account.area') : areaEn || t('account.area')}</p>
                {activeRole ? (
                  <p className="mt-0.5 text-xs font-medium text-primary">
                    {ROLE_TITLES_BN_LABELS[activeRole.role] ?? activeRole.role}
                  </p>
                ) : null}
              </div>
            </div>
            {editing ? (
              <EditProfileForm user={user} verified={isVerified} onDone={() => setEditing(false)} />
            ) : (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg bg-gray-50 p-4 text-sm">
                {rows.map(([label, value]) => (
                  <React.Fragment key={label}>
                    <dt className="text-gray-500">{label}</dt>
                    <dd className="text-right text-gray-800">{value}</dd>
                  </React.Fragment>
                ))}
              </dl>
            )}
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setEditing((v) => !v)}>
                <span className="flex items-center gap-1.5">
                  <Pencil size={14} />
                  {editing ? t('account.cancel') : t('account.edit')}
                </span>
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <div className="flex gap-1 rounded-lg bg-gray-100 p-1" role="tablist">
        {(
          [
            ['requests', t('account.myRequests')],
            ['donations', t('account.myDonations')],
            ['notifications', t('account.notifications')],
            ['settings', t('account.settings')]
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            role="tab"
            aria-selected={tab === v}
            onClick={() => switchTab(v)}
            className={`flex-1 rounded-md px-3 py-2 text-sm font-medium ${
              tab === v ? 'bg-white shadow-sm' : 'text-gray-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'requests' ? (
        (requests.data?.items ?? []).length === 0 ? (
          <EmptyState title={t('account.empty')} />
        ) : (
          <div className="space-y-2">
            {(requests.data?.items ?? []).map((r) => (
              <Card key={r.id} className="flex items-center justify-between p-3 text-sm">
                <span className="font-medium">{r.blood_group} · {r.bags} {t('requests.bags')}</span>
                <span className="text-gray-500">{formatDateTime(r.created_at, lang)}</span>
              </Card>
            ))}
          </div>
        )
      ) : null}

      {tab === 'donations' ? (
        (donations.data?.items ?? []).length === 0 ? (
          <EmptyState title={t('account.empty')} />
        ) : (
          <div className="space-y-2">
            {(donations.data?.items ?? []).map((d) => (
              <Card key={d.id} className="p-3 text-sm">
                {formatDate(d.donated_at, lang)}
              </Card>
            ))}
          </div>
        )
      ) : null}

      {tab === 'notifications' ? (
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            disabled={(unreadCount.data ?? 0) === 0}
            onClick={() => markAllRead()}
          >
            {t('account.markAllRead')}
          </Button>
        </div>
      ) : null}

      {tab === 'notifications' ? (
        (notifications.data?.items ?? []).length === 0 ? (
          <EmptyState title={t('account.empty')} />
        ) : (
          <div className="space-y-2">
            {(notifications.data?.items ?? []).map((n) => (
              <Card key={n.id} className={`p-3 text-sm ${n.is_read ? '' : 'border-primary-100 bg-primary-50/40'}`}>
                <p className="flex items-center gap-2 font-medium">
                  {!n.is_read ? <span aria-hidden className="inline-block h-2 w-2 shrink-0 rounded-full bg-primary" /> : null}
                  {n.title}
                </p>
                <p className="text-gray-500">{n.body}</p>
                <p className="mt-1 text-xs text-gray-400">{formatDateTime(n.created_at, lang)}</p>
              </Card>
            ))}
          </div>
        )
      ) : null}

      {tab === 'settings' && user ? (
        <SettingsPanel
          user={{
            theme: user.theme,
            push_enabled: user.push_enabled,
            push_prefs: user.push_prefs
          }}
        />
      ) : null}
    </div>
  );
}

function SettingsPanel({
  user
}: {
  user: {
    theme?: string;
    push_enabled?: boolean | number;
    push_prefs?: Record<string, boolean> | string | null;
  };
}) {
  const { t } = useTranslation();
  const [updateProfile] = useUpdateProfileMutation();
  const prefs: Record<string, boolean> =
    typeof user.push_prefs === 'string'
      ? (() => {
          try {
            return JSON.parse(user.push_prefs);
          } catch {
            return {};
          }
        })()
      : user.push_prefs ?? {};
  const pushOn = user.push_enabled === undefined ? true : user.push_enabled === true || user.push_enabled === 1;
  const [pushEnabled, setPushEnabled] = React.useState(pushOn);
  const [categoryState, setCategoryState] = React.useState<Record<string, boolean>>({
    BLOOD_REQUEST_MATCH: prefs.BLOOD_REQUEST_MATCH !== false,
    REQUEST_RESPONSE: prefs.REQUEST_RESPONSE !== false,
    BROADCAST: prefs.BROADCAST !== false,
    DONATION_REMINDER: prefs.DONATION_REMINDER !== false,
    EVENT: prefs.EVENT !== false,
    BADGE_EARNED: prefs.BADGE_EARNED !== false
  });
  const [saved, setSaved] = React.useState(false);

  const setPref = async (patch: Parameters<typeof updateProfile>[0]) => {
    setSaved(false);
    try {
      await updateProfile(patch).unwrap();
      setSaved(true);
    } catch {
      /* surfaced by the button state; the panel stays interactive */
    }
  };

  const categoryKeys: [string, string][] = [
    ['BLOOD_REQUEST_MATCH', t('account.catUrgent')],
    ['REQUEST_RESPONSE', t('account.catResponse')],
    ['BROADCAST', t('account.catNotice')],
    ['DONATION_REMINDER', t('account.catReminder')],
    ['EVENT', t('account.catEvent')],
    ['BADGE_EARNED', t('account.catBadge')]
  ];

  return (
    <div className="space-y-3">
      <Card className="space-y-2 p-4">
        <h3 className="font-semibold">{t('account.pushSettings')}</h3>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>{t('account.pushEnabled')}</span>
          <input
            type="checkbox"
            checked={pushEnabled}
            onChange={(e) => {
              setPushEnabled(e.target.checked);
              void setPref({ push_enabled: e.target.checked });
            }}
          />
        </label>
        {categoryKeys.map(([key, label]) => (
          <label key={key} className="flex items-center justify-between gap-3 text-sm">
            <span>{label}</span>
            <input
              type="checkbox"
              disabled={!pushEnabled}
              checked={categoryState[key]}
              onChange={(e) => {
                const next = { ...categoryState, [key]: e.target.checked };
                setCategoryState(next);
                void setPref({ push_prefs: { ...next } });
              }}
            />
          </label>
        ))}
      </Card>
      <Card className="space-y-2 p-4">
        <h3 className="font-semibold">{t('account.deactivateTitle')}</h3>
        <p className="text-sm text-gray-500">{t('account.deactivateBody')}</p>
        <DeactivateButton />
      </Card>
      {saved ? <p className="text-sm text-green-600">{t('account.saved')}</p> : null}
    </div>
  );
}

function DeactivateButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [deactivate, { isLoading }] = useDeactivateAccountMutation();
  const [confirming, setConfirming] = React.useState(false);

  const run = async () => {
    try {
      await deactivate().unwrap();
      clearSession();
      navigate('/');
      window.location.reload();
    } catch {
      setConfirming(false);
    }
  };

  if (!confirming) {
    return (
      <Button variant="outline" className="text-red-600" onClick={() => setConfirming(true)}>
        {t('account.deactivateTitle')}
      </Button>
    );
  }
  return (
    <div className="flex gap-2">
      <Button variant="destructive" onClick={run} disabled={isLoading}>
        {t('account.deactivateConfirm')}
      </Button>
      <Button variant="outline" onClick={() => setConfirming(false)}>
        {t('account.cancel')}
      </Button>
    </div>
  );
}

function EditProfileForm({
  user,
  verified,
  onDone
}: {
  user: {
    name: string;
    gender: string;
    birth_date: string;
    blood_group: string;
    district_id?: number;
    upazila_id?: number;
    union_id?: number | null;
    weight_kg?: number | null;
    address_line?: string | null;
    village_ward?: string | null;
    health_notes?: string | null;
    exercises_regularly?: number | boolean | null;
    last_donation_date?: string | null;
    donation_volume_ml?: number | string | null;
    is_available?: boolean | number;
  };
  verified: boolean;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = React.useState(user.name);
  const [gender, setGender] = React.useState(user.gender || 'male');
  const [birthDate, setBirthDate] = React.useState(user.birth_date ?? '');
  const [blood, setBlood] = React.useState(user.blood_group);
  const [districtId, setDistrictId] = React.useState<number | null>(user.district_id ?? null);
  const [upazilaId, setUpazilaId] = React.useState<number | null>(user.upazila_id ?? null);
  const [unionId, setUnionId] = React.useState<number | null>(user.union_id ?? null);
  const [weight, setWeight] = React.useState(user.weight_kg ? String(user.weight_kg) : '');
  const [address, setAddress] = React.useState(user.address_line ?? '');
  const [villageWard, setVillageWard] = React.useState(user.village_ward ?? '');
  const [healthNotes, setHealthNotes] = React.useState(user.health_notes ?? '');
  const [exercises, setExercises] = React.useState(
    user.exercises_regularly === null || user.exercises_regularly === undefined ? '' : Number(user.exercises_regularly) ? 'yes' : 'no'
  );
  const [lastDonation, setLastDonation] = React.useState(user.last_donation_date ?? '');
  const [volume, setVolume] = React.useState(
    user.donation_volume_ml === null || user.donation_volume_ml === undefined
      ? ''
      : user.donation_volume_ml === 350 || user.donation_volume_ml === 450
        ? String(user.donation_volume_ml)
        : 'other'
  );
  const [otherVolume, setOtherVolume] = React.useState(
    user.donation_volume_ml !== null && user.donation_volume_ml !== undefined && user.donation_volume_ml !== 350 && user.donation_volume_ml !== 450
      ? String(user.donation_volume_ml)
      : ''
  );
  const [available, setAvailable] = React.useState(user.is_available === true || user.is_available === 1);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const [updateProfile] = useUpdateProfileMutation();
  const [updateAvailability] = useUpdateAvailabilityMutation();
  const districts = useDistrictsQuery();
  const upazilas = useUpazilasQuery(districtId ?? 0, { skip: !districtId });
  const unions = useUnionsQuery(upazilaId ?? 0, { skip: !upazilaId });

  const age = birthDate
    ? Math.floor((Date.now() - new Date(birthDate).getTime()) / (365.25 * 24 * 3600 * 1000))
    : 0;

  const save = async () => {
    setError(null);
    if (name.trim().length < 2) {
      setError(t('account.nameRequired'));
      return;
    }
    if (!verified && (!birthDate || age < 18 || new Date(birthDate) > new Date())) {
      setError(t('auth.age18'));
      return;
    }
    if (!districtId || !upazilaId) {
      setError(t('account.locationRequired'));
      return;
    }
    setBusy(true);
    try {
      await updateProfile({
        name: name.trim(),
        gender: gender as 'male' | 'female' | 'other',
        ...(verified ? {} : { birth_date: birthDate, blood_group: blood }),
        district_id: districtId,
        upazila_id: upazilaId,
        union_id: unionId,
        weight_kg: weight ? Number(weight) : null,
        address_line: address.trim() || null,
        village_ward: villageWard.trim() || null,
        health_notes: healthNotes.trim() || null,
        exercises_regularly: exercises === '' ? null : exercises === 'yes' ? 1 : 0,
        last_donation_date: lastDonation || null,
        donation_volume_ml:
          volume === '' || volume === 'other'
            ? otherVolume
              ? Number(otherVolume)
              : null
            : Number(volume)
      }).unwrap();
      if ((user.is_available === true || user.is_available === 1) !== available) {
        await updateAvailability(available).unwrap();
      }
      onDone();
    } catch (e) {
      const code = errCode(e);
      if (code === 'underage') setError(t('auth.age18'));
      else if (code === 'invalid_location') setError(t('account.invalidLocation'));
      else setError(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="acc-name">{t('auth.name')}</Label>
          <Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-blood">{t('auth.bloodGroup')}{verified ? ` · ${t('account.verifiedLock')}` : ''}</Label>
          <Select id="acc-blood" value={blood} disabled={verified} onChange={(e) => setBlood(e.target.value)}>
            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-gender">{t('auth.gender')}</Label>
          <Select id="acc-gender" value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="male">{t('auth.male')}</option>
            <option value="female">{t('auth.female')}</option>
            <option value="other">{t('auth.other')}</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-birth">{t('auth.birthDate')}{verified ? ` · ${t('account.verifiedLock')}` : ''}</Label>
          <Input id="acc-birth" type="date" value={birthDate} disabled={verified} onChange={(e) => setBirthDate(e.target.value)} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="acc-district">{t('donors.district')}</Label>
          <Select
            id="acc-district"
            value={districtId ?? ''}
            onChange={(e) => {
              setDistrictId(e.target.value ? Number(e.target.value) : null);
              setUpazilaId(null);
              setUnionId(null);
            }}
          >
            <option value="">—</option>
            {sortByName(districts.data?.items ?? []).map((d) => (
              <option key={d.id} value={d.id}>{locName(d)}</option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-upazila">{t('donors.upazila')}</Label>
          <Select
            id="acc-upazila"
            value={upazilaId ?? ''}
            disabled={!districtId}
            onChange={(e) => {
              setUpazilaId(e.target.value ? Number(e.target.value) : null);
              setUnionId(null);
            }}
          >
            <option value="">—</option>
            {sortByName(upazilas.data?.items ?? []).map((u) => (
              <option key={u.id} value={u.id}>{locName(u)}</option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-union">{t('donors.union')}</Label>
          <Select
            id="acc-union"
            value={unionId ?? ''}
            disabled={!upazilaId}
            onChange={(e) => setUnionId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">—</option>
            {sortByName(unions.data?.items ?? []).map((u) => (
              <option key={u.id} value={u.id}>{locName(u)}</option>
            ))}
          </Select>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="acc-weight">{t('account.weight')}</Label>
          <Input id="acc-weight" type="number" min={20} max={200} value={weight} onChange={(e) => setWeight(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-address">{t('account.village')}</Label>
          <Input id="acc-address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-village-ward">{t('account.villageWard')}</Label>
          <Input id="acc-village-ward" value={villageWard} onChange={(e) => setVillageWard(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-last-donation">{t('account.lastDonationDate')}</Label>
          <Input id="acc-last-donation" type="date" value={lastDonation} onChange={(e) => setLastDonation(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="acc-volume">{t('account.donationVolume')}</Label>
          <Select id="acc-volume" value={volume} onChange={(e) => setVolume(e.target.value)}>
            <option value="">{t('account.optionalField')}</option>
            <option value="350">350 ml</option>
            <option value="450">450 ml</option>
            <option value="other">{t('account.volumeOther')}</option>
          </Select>
        </div>
        {volume === 'other' ? (
          <div className="space-y-1.5">
            <Label htmlFor="acc-volume-other">{t('account.donationVolume')} (ml)</Label>
            <Input id="acc-volume-other" type="number" min={1} value={otherVolume} onChange={(e) => setOtherVolume(e.target.value)} />
          </div>
        ) : null}
        <div className="space-y-1.5">
          <Label>{t('account.exercises')}</Label>
          <div className="flex gap-3 text-sm">
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={exercises === 'yes'} onChange={() => setExercises('yes')} />
              {t('account.exercisesYes')}
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={exercises === 'no'} onChange={() => setExercises('no')} />
              {t('account.exercisesNo')}
            </label>
          </div>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="acc-health-notes">{t('account.healthNotes')}</Label>
        <textarea
          id="acc-health-notes"
          className="w-full rounded-md border px-3 py-2 text-sm"
          rows={3}
          value={healthNotes}
          onChange={(e) => setHealthNotes(e.target.value)}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
        {t('account.availableNow')}
      </label>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <div className="flex justify-end gap-2">
        <Button onClick={save} disabled={busy}>
          {busy ? t('account.saving') : t('account.save')}
        </Button>
      </div>
    </div>
  );
}
