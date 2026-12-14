import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDistrictsQuery, useUpazilasQuery, useUnionsQuery } from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { useSession } from '@/app/hooks';
import { Button, Card, Input, Label, Select, Textarea } from '@/components/ui';
import { API_BASE_URL } from '@/lib/constants';
import { getAccessToken } from '@/lib/auth-store';
import { locName, sortByName } from '@/lib/locations';

export function RequestBloodPage() {
  const { t } = useTranslation();
  const session = useSession();
  const navigate = useNavigate();

  const [patientName, setPatientName] = React.useState('');
  const [blood, setBlood] = React.useState('');
  const [bags, setBags] = React.useState(1);
  const [hospital, setHospital] = React.useState('');
  const [districtId, setDistrictId] = React.useState<number | null>(null);
  const [upazilaId, setUpazilaId] = React.useState<number | null>(null);
  const [unionId, setUnionId] = React.useState<number | null>(null);
  const [phone, setPhone] = React.useState('');
  const [neededBy, setNeededBy] = React.useState('');
  const [urgent, setUrgent] = React.useState(false);
  const [note, setNote] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [successId, setSuccessId] = React.useState<number | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [searchParams] = useSearchParams();

  React.useEffect(() => {
    const b = searchParams.get('blood');
    if (b) setBlood(b);
    const d = searchParams.get('district_id');
    if (d) setDistrictId(Number(d));
    const u = searchParams.get('upazila_id');
    if (u) setUpazilaId(Number(u));
    const un = searchParams.get('union_id');
    if (un) setUnionId(Number(un));
  }, [searchParams]);

  useSeo({
    title: `${t('requestBlood.title')} — BloodBD`,
    description: t('requestBlood.title'),
    path: '/request-blood',
    noindex: true
  });

  const districts = useDistrictsQuery();
  const upazilas = useUpazilasQuery(districtId ?? 0, { skip: !districtId });
  const unions = useUnionsQuery(upazilaId ?? 0, { skip: !upazilaId });

  const submit = async () => {
    setError(null);
    if (!blood) {
      setError(t('requestBlood.bloodRequired'));
      return;
    }
    if (!districtId) {
      setError(t('requestBlood.districtRequired'));
      return;
    }
    if (!upazilaId) {
      setError(t('requestBlood.upazilaRequired'));
      return;
    }
    if (!neededBy) {
      setError(t('requestBlood.neededByRequired'));
      return;
    }
    if (new Date(neededBy).getTime() <= Date.now()) {
      setError(t('requestBlood.neededByFuture'));
      return;
    }
    if (phone.trim().length < 10) {
      setError(t('requestBlood.phoneRequired'));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAccessToken() ?? ''}`
        },
        body: JSON.stringify({
          patient_name: patientName || undefined,
          blood_group: blood,
          bags,
          hospital_name: hospital.trim().length >= 2 ? hospital.trim() : undefined,
          district_id: districtId,
          upazila_id: upazilaId ?? undefined,
          union_id: unionId ?? undefined,
          contact_phone: phone.startsWith('+') ? phone : `+880${phone.replace(/^0+/, '')}`,
          note: note || undefined,
          is_urgent: urgent,
          needed_by: new Date(neededBy).toISOString()
        })
      });
      const json = await res.json();
      if (!res.ok) {
        const code = String(json?.error?.code ?? '');
        const details = json?.error?.details as Record<string, string[]> | undefined;
        if (code.toLowerCase() === 'request_limit_reached') setError(t('requestBlood.limitReached'));
        else if (code === 'invalid_date') setError(t('requestBlood.neededByFuture'));
        else if (code === 'account_suspended') setError(t('auth.accountSuspended'));
        else if (code === 'validation_error' && details?.hospital_name) setError(t('requestBlood.hospitalRequired'));
        else if (code === 'validation_error' && details?.needed_by) setError(t('requestBlood.neededByFuture'));
        else setError(t('common.error'));
        return;
      }
      setSuccessId(json.data.id);
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  if (!session) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <p className="font-medium">{t('requestBlood.loginFirst')}</p>
        <Link to="/login" className="mt-4 inline-block">
          <Button size="lg">{t('nav.login')}</Button>
        </Link>
      </Card>
    );
  }

  if (successId) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <p className="text-lg font-semibold text-green-700">{t('requestBlood.success')}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button onClick={() => navigate(`/requests/${successId}`)}>{t('requestBlood.viewRequest')}</Button>
          <Button variant="outline" onClick={() => { setSuccessId(null); setBags(1); setNote(''); }}>
            {t('requestBlood.title')}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">{t('requestBlood.title')}</h1>
      <Card className="space-y-4 p-6">
        <div className="space-y-1.5">
          <Label htmlFor="rb-patient">{t('requestBlood.patientName')}</Label>
          <Input id="rb-patient" value={patientName} onChange={(e) => setPatientName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>{t('requestBlood.bloodGroup')}</Label>
          <div className="flex flex-wrap gap-2">
            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={blood === g}
                onClick={() => setBlood(g)}
                className={`h-10 w-14 rounded-full border text-sm font-bold ${
                  blood === g ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="rb-bags">{t('requestBlood.bags')}: {bags}</Label>
            <input
              id="rb-bags"
              type="range"
              min={1}
              max={10}
              value={bags}
              onChange={(e) => setBags(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rb-hospital">{t('requestBlood.hospital')}</Label>
            <Input id="rb-hospital" value={hospital} onChange={(e) => setHospital(e.target.value)} />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="rb-district">{t('requestBlood.district')}</Label>
            <Select id="rb-district" value={districtId ?? ''} onChange={(e) => { setDistrictId(e.target.value ? Number(e.target.value) : null); setUpazilaId(null); setUnionId(null); }}>
              <option value="">—</option>
              {sortByName(districts.data?.items ?? []).map((d) => (
                <option key={d.id} value={d.id}>{locName(d)}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rb-upazila">{t('requestBlood.upazila')}</Label>
            <Select id="rb-upazila" value={upazilaId ?? ''} disabled={!districtId} onChange={(e) => { setUpazilaId(e.target.value ? Number(e.target.value) : null); setUnionId(null); }}>
              <option value="">—</option>
              {sortByName(upazilas.data?.items ?? []).map((u) => (
                <option key={u.id} value={u.id}>{locName(u)}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rb-union">{t('requestBlood.union')}</Label>
            <Select id="rb-union" value={unionId ?? ''} disabled={!upazilaId} onChange={(e) => setUnionId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">—</option>
              {sortByName(unions.data?.items ?? []).map((u) => (
                <option key={u.id} value={u.id}>{locName(u)}</option>
              ))}
            </Select>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="rb-phone">{t('requestBlood.contactPhone')}</Label>
            <Input id="rb-phone" dir="ltr" inputMode="tel" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rb-need">{t('requestBlood.neededBy')}</Label>
            <Input id="rb-need" type="datetime-local" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-red-700">
          <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
          {t('requestBlood.urgent')}
        </label>
        <div className="space-y-1.5">
          <Label htmlFor="rb-note">{t('requestBlood.note')}</Label>
          <Textarea id="rb-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button size="lg" className="w-full" onClick={submit} disabled={busy}>
          {t('requestBlood.submit')}
        </Button>
      </Card>
    </div>
  );
}
