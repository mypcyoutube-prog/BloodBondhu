import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { useDistrictsQuery, useUpazilasQuery } from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { API_BASE_URL } from '@/lib/constants';
import { Button, Card, Input, Label, Select, Textarea } from '@/components/ui';
import { locName, sortByName } from '@/lib/locations';

export function VolunteerPage() {
  const { t } = useTranslation();
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [districtId, setDistrictId] = React.useState<number | null>(null);
  const [upazilaId, setUpazilaId] = React.useState<number | null>(null);
  const [message, setMessage] = React.useState('');
  const [website, setWebsite] = React.useState('');
  const [status, setStatus] = React.useState<'idle' | 'sent' | 'error'>('idle');
  const [busy, setBusy] = React.useState(false);

  useSeo({ title: `${t('volunteer.title')} — BloodBD`, path: '/volunteer' });

  const districts = useDistrictsQuery();
  const upazilas = useUpazilasQuery(districtId ?? 0, { skip: !districtId });

  const submit = async () => {
    if (website) return;
    const digits = phone.replace(/\D/g, '');
    if (!name.trim() || digits.length < 10) return;
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE_URL}/public/volunteer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: `+880${digits.replace(/^0+/, '')}`,
          district_id: districtId ?? undefined,
          upazila_id: upazilaId ?? undefined,
          message: message || undefined,
          website: website || undefined
        })
      });
      setStatus(res.ok ? 'sent' : 'error');
    } catch {
      setStatus('error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t('volunteer.title')}</h1>
      <Card className="space-y-4 p-6">
        {status === 'sent' ? (
          <p className="text-sm font-medium text-green-700">{t('volunteer.success')}</p>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="v-name">{t('volunteer.name')}</Label>
              <Input id="v-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-phone">{t('volunteer.phone')}</Label>
              <Input id="v-phone" dir="ltr" inputMode="tel" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="v-district">{t('volunteer.district')}</Label>
                <Select id="v-district" value={districtId ?? ''} onChange={(e) => { setDistrictId(e.target.value ? Number(e.target.value) : null); setUpazilaId(null); }}>
                  <option value="">—</option>
                  {sortByName(districts.data?.items ?? []).map((d) => (
                    <option key={d.id} value={d.id}>{locName(d)}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-upazila">—</Label>
                <Select id="v-upazila" value={upazilaId ?? ''} disabled={!districtId} onChange={(e) => setUpazilaId(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">—</option>
                  {sortByName(upazilas.data?.items ?? []).map((u) => (
                    <option key={u.id} value={u.id}>{locName(u)}</option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="v-message">{t('volunteer.message')}</Label>
              <Textarea id="v-message" value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="hidden"
            />
            {status === 'error' ? <p className="text-sm text-red-600">{t('volunteer.error')}</p> : null}
            <Button className="w-full" size="lg" onClick={submit} disabled={busy}>
              {t('volunteer.submit')}
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}
