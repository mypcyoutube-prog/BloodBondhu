import * as React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDistrictsQuery, useUpazilasQuery, useUnionsQuery, useAppConfigQuery } from '@/api/publicApi';
import { useRegisterMutation } from '@/api/authApi';
import { setSession, getSession } from '@/lib/auth-store';
import { useSeo } from '@/lib/seo';
import { Button, Card, Input, Label, Select } from '@/components/ui';
import { errMessage, errCode } from '@/api/baseApi';

export function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const registrationToken = getSession()?.registrationToken ?? '';
  const { data: appConfig } = useAppConfigQuery();
  const otpEnabled = appConfig?.otp_enabled === true;
  const directRegistration = !registrationToken && !otpEnabled;

  const [phone, setPhone] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [passwordConfirm, setPasswordConfirm] = React.useState('');
  const [name, setName] = React.useState('');
  const [gender, setGender] = React.useState('male');
  const [birthDate, setBirthDate] = React.useState('');
  const [blood, setBlood] = React.useState('');
  const [districtId, setDistrictId] = React.useState<number | null>(null);
  const [upazilaId, setUpazilaId] = React.useState<number | null>(null);
  const [unionId, setUnionId] = React.useState<number | null>(null);
  const [lastDonation, setLastDonation] = React.useState('');
  const [available, setAvailable] = React.useState(true);
  const [consentPrivacy, setConsentPrivacy] = React.useState(false);
  const [consentListing, setConsentListing] = React.useState(true);
  const [consentNotifications, setConsentNotifications] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const [register] = useRegisterMutation();

  useSeo({ title: `${t('auth.registerTitle')} — BloodBD`, path: '/register', noindex: true });

  const districts = useDistrictsQuery();
  const upazilas = useUpazilasQuery(districtId ?? 0, { skip: !districtId });
  const unions = useUnionsQuery(upazilaId ?? 0, { skip: !upazilaId });

  const ageOk = React.useMemo(() => {
    if (!birthDate) return false;
    const b = new Date(birthDate);
    const age = (Date.now() - b.getTime()) / (365.25 * 24 * 3600 * 1000);
    return age >= 18;
  }, [birthDate]);

  const submit = async () => {
    setError(null);
    if (!registrationToken && otpEnabled) {
      setError(t('auth.otpRequiredToRegister'));
      return;
    }
    const digits = phone.replace(/\D/g, '');
    if (directRegistration && (digits.length < 10 || digits.length > 14)) {
      setError(t('auth.phoneInvalid'));
      return;
    }
    if (directRegistration && (password.length < 8 || password !== passwordConfirm)) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    if (!name.trim() || !blood || !ageOk || !districtId || !upazilaId || !consentPrivacy) {
      setError(t('common.error'));
      return;
    }
    setBusy(true);
    try {
      const result = await register({
        ...(registrationToken ? { registrationToken } : { phone: phone.trim(), password }),
        name: name.trim(),
        blood_group: blood,
        gender,
        birth_date: birthDate,
        district_id: districtId,
        upazila_id: upazilaId,
        union_id: unionId ?? undefined,
        last_donation_date: lastDonation || null,
        is_available: available,
        consents: {
          privacy: true,
          donor_listing: consentListing,
          notifications: consentNotifications,
          age18: true
        }
      }).unwrap();
      if (result.user && result.accessToken && result.refreshToken) {
        setSession({
          user: result.user,
          accessToken: result.accessToken,
          refreshToken: result.refreshToken
        });
        navigate('/account');
      } else {
        setError(t('common.error'));
      }
    } catch (e) {
      const code = errCode(e);
      if (code === 'phone_already_registered') setError(t('auth.phoneTaken'));
      else setError(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t('auth.registerTitle')}</h1>
      <Card className="space-y-4 p-6">
        {directRegistration ? (
          <>
            <p className="text-sm text-gray-600">{t('auth.directRegisterHint')}</p>
            <div className="space-y-1.5">
              <Label htmlFor="reg-phone">{t('auth.phone')}</Label>
              <Input
                id="reg-phone"
                dir="ltr"
                inputMode="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="reg-password">{t('auth.password')}</Label>
                <Input
                  id="reg-password"
                  type="password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-password2">{t('auth.passwordConfirm')}</Label>
                <Input
                  id="reg-password2"
                  type="password"
                  dir="ltr"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                />
              </div>
            </div>
          </>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor="reg-name">{t('auth.name')}</Label>
          <Input id="reg-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="reg-gender">{t('auth.gender')}</Label>
            <Select id="reg-gender" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="male">{t('auth.male')}</option>
              <option value="female">{t('auth.female')}</option>
              <option value="other">{t('auth.other')}</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-birth">{t('auth.birthDate')}</Label>
            <Input id="reg-birth" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
          </div>
        </div>
        {!ageOk && birthDate ? <p className="text-sm text-red-600">{t('auth.age18')}</p> : null}
        <div className="space-y-1.5">
          <Label>{t('auth.bloodGroup')}</Label>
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
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="reg-district">{t('donors.district')}</Label>
            <Select id="reg-district" value={districtId ?? ''} onChange={(e) => { setDistrictId(e.target.value ? Number(e.target.value) : null); setUpazilaId(null); setUnionId(null); }}>
              <option value="">—</option>
              {(districts.data?.items ?? []).map((d) => (
                <option key={d.id} value={d.id}>{d.name_bn}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-upazila">{t('donors.upazila')}</Label>
            <Select id="reg-upazila" value={upazilaId ?? ''} disabled={!districtId} onChange={(e) => { setUpazilaId(e.target.value ? Number(e.target.value) : null); setUnionId(null); }}>
              <option value="">—</option>
              {(upazilas.data?.items ?? []).map((u) => (
                <option key={u.id} value={u.id}>{u.name_bn}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-union">{t('donors.union')}</Label>
            <Select id="reg-union" value={unionId ?? ''} disabled={!upazilaId} onChange={(e) => setUnionId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">—</option>
              {(unions.data?.items ?? []).map((u) => (
                <option key={u.id} value={u.id}>{u.name_bn}</option>
              ))}
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-lastdonation">{t('auth.lastDonation')}</Label>
          <Input id="reg-lastdonation" type="date" value={lastDonation} onChange={(e) => setLastDonation(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
          {t('auth.available')}
        </label>
        <div className="space-y-2 border-t pt-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={consentPrivacy} onChange={(e) => setConsentPrivacy(e.target.checked)} />
            {t('auth.privacy')}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={consentListing} onChange={(e) => setConsentListing(e.target.checked)} />
            {t('auth.donorListing')}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={consentNotifications} onChange={(e) => setConsentNotifications(e.target.checked)} />
            {t('auth.notifications')}
          </label>
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button className="w-full" size="lg" onClick={submit} disabled={busy}>
          {t('auth.submit')}
        </Button>
        <p className="text-center text-sm text-gray-600">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            {t('auth.loginNow')}
          </Link>
        </p>
      </Card>
    </div>
  );
}
