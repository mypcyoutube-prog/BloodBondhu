import * as React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useDistrictsQuery, useUpazilasQuery, useUnionsQuery, useAppConfigQuery } from '@/api/publicApi';
import { useRegisterMutation } from '@/api/authApi';
import { setSession, getSession } from '@/lib/auth-store';
import { useSeo } from '@/lib/seo';
import { Button, Card, Input, Label, Select } from '@/components/ui';
import { errMessage, errCode } from '@/api/baseApi';
import { locName, sortByName } from '@/lib/locations';

const STEPS = [1, 2, 3] as const;

const POLICY_VERSION = '2026-01';

export function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const registrationToken = getSession()?.registrationToken ?? '';
  const { data: appConfig } = useAppConfigQuery();
  const otpEnabled = appConfig?.otp_enabled === true;
  const directRegistration = !registrationToken && !otpEnabled;

  const [step, setStep] = React.useState<(typeof STEPS)[number]>(1);
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [passwordConfirm, setPasswordConfirm] = React.useState('');
  const [name, setName] = React.useState('');
  const [gender, setGender] = React.useState('male');
  const [birthDate, setBirthDate] = React.useState('');
  const [blood, setBlood] = React.useState('');
  const [districtId, setDistrictId] = React.useState<number | null>(null);
  const [upazilaId, setUpazilaId] = React.useState<number | null>(null);
  const [unionId, setUnionId] = React.useState<number | null>(null);
  const [villageWard, setVillageWard] = React.useState('');
  const [lastDonation, setLastDonation] = React.useState('');
  const [donationVolume, setDonationVolume] = React.useState('');
  const [healthNotes, setHealthNotes] = React.useState('');
  const [exercises, setExercises] = React.useState<boolean | null>(null);
  const [weight, setWeight] = React.useState('');
  const [address, setAddress] = React.useState('');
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

  const age = React.useMemo(() => {
    if (!birthDate) return null;
    const b = new Date(birthDate);
    return (Date.now() - b.getTime()) / (365.25 * 24 * 3600 * 1000);
  }, [birthDate]);
  const ageOk = age !== null && age >= 18 && new Date(birthDate) <= new Date();

  const phoneDigits = phone.replace(/\D/g, '');
  const phoneOk = phoneDigits.length >= 10 && phoneDigits.length <= 14;
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordOk = password.length >= 8 && password === passwordConfirm;

  const stepValid = (s: number): boolean => {
    if (s === 1) return name.trim().length >= 2 && !!birthDate && ageOk;
    if (s === 2) return !!blood && !!districtId && !!upazilaId;
    if (directRegistration) return phoneOk && emailOk && passwordOk && consentPrivacy;
    return emailOk && consentPrivacy;
  };

  const next = () => {
    setError(null);
    if (!stepValid(step)) {
      setError(t('reg.fillRequired'));
      return;
    }
    setStep(Math.min(step + 1, 3) as (typeof STEPS)[number]);
  };
  const back = () => {
    setError(null);
    setStep(Math.max(step - 1, 1) as (typeof STEPS)[number]);
  };

  const submit = async () => {
    setError(null);
    if (!registrationToken && otpEnabled) {
      setError(t('auth.otpRequiredToRegister'));
      return;
    }
    if (!stepValid(3)) {
      setError(directRegistration && !passwordOk ? t('auth.passwordMismatch') : t('reg.fillRequired'));
      return;
    }
    setBusy(true);
    try {
      const result = await register({
        ...(registrationToken ? { registrationToken } : { phone: phone.trim(), password }),
        email: email.trim(),
        name: name.trim(),
        blood_group: blood,
        gender,
        birth_date: birthDate,
        district_id: districtId!,
        upazila_id: upazilaId!,
        union_id: unionId ?? undefined,
        village_ward: villageWard.trim() || undefined,
        last_donation_date: lastDonation || null,
        last_donation_volume_ml: donationVolume ? Number(donationVolume) : null,
        health_notes: healthNotes.trim() || undefined,
        exercises_regularly: exercises,
        weight_kg: weight ? Number(weight) : undefined,
        address_line: address.trim() || undefined,
        is_available: available,
        consents: {
          privacy: true,
          donor_listing: consentListing,
          notifications: consentNotifications,
          age18: true,
          policy_version: POLICY_VERSION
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
      else if (code === 'email_already_registered') setError(t('auth.emailTaken'));
      else setError(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const stepLabel = (s: number) => (s === 1 ? t('reg.s1') : s === 2 ? t('reg.s2') : t('reg.s3'));

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t('auth.registerTitle')}</h1>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium text-gray-500">
          <span>
            {t('reg.stepXof', { n: step })} — {stepLabel(step)}
          </span>
          <span dir="ltr">{Math.round((step / 3) * 100)}%</span>
        </div>
        <div className="flex gap-1.5">
          {STEPS.map((s) => (
            <div
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                s <= step ? 'bg-red-600' : 'bg-gray-200'
              }`}
            />
          ))}
        </div>
      </div>

      <Card className="space-y-4 p-6">
        {step === 1 ? (
          <>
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
            {birthDate && !ageOk ? <p className="text-sm text-red-600">{t('auth.age18')}</p> : null}
          </>
        ) : null}

        {step === 2 ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="reg-blood">{t('auth.bloodGroup')}</Label>
              <Select id="reg-blood" value={blood} onChange={(e) => setBlood(e.target.value)}>
                <option value="">—</option>
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="reg-district">{t('donors.district')}</Label>
                <Select
                  id="reg-district"
                  value={districtId ?? ''}
                  onChange={(e) => {
                    setDistrictId(e.target.value ? Number(e.target.value) : null);
                    setUpazilaId(null);
                    setUnionId(null);
                  }}
                >
                  <option value="">—</option>
                  {sortByName(districts.data?.items ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {locName(d)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-upazila">{t('donors.upazila')}</Label>
                <Select
                  id="reg-upazila"
                  value={upazilaId ?? ''}
                  disabled={!districtId}
                  onChange={(e) => {
                    setUpazilaId(e.target.value ? Number(e.target.value) : null);
                    setUnionId(null);
                  }}
                >
                  <option value="">—</option>
                  {sortByName(upazilas.data?.items ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {locName(u)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-union">{t('donors.union')}</Label>
                <Select
                  id="reg-union"
                  value={unionId ?? ''}
                  disabled={!upazilaId}
                  onChange={(e) => setUnionId(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">—</option>
                  {sortByName(unions.data?.items ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {locName(u)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="reg-lastdonation">{t('auth.lastDonation')}</Label>
                <Input
                  id="reg-lastdonation"
                  type="date"
                  value={lastDonation}
                  onChange={(e) => setLastDonation(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-weight">{t('reg.weight')}</Label>
                <Input
                  id="reg-weight"
                  type="number"
                  min={20}
                  max={200}
                  dir="ltr"
                  placeholder="—"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reg-address">{t('reg.address')}</Label>
              <Input id="reg-address" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-villageward">{t('reg.villageWard')}</Label>
                <Input
                  id="reg-villageward"
                  value={villageWard}
                  onChange={(e) => setVillageWard(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-volume">{t('reg.donationVolume')}</Label>
                <Select
                  id="reg-volume"
                  dir="ltr"
                  value={donationVolume}
                  onChange={(e) => setDonationVolume(e.target.value)}
                >
                  <option value="">—</option>
                  <option value="350">350</option>
                  <option value="450">450</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reg-health">{t('reg.healthNotes')}</Label>
              <textarea
                id="reg-health"
                maxLength={500}
                rows={2}
                className="flex w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                value={healthNotes}
                onChange={(e) => setHealthNotes(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('reg.exercisesRegularly')}</Label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setExercises(true)}
                  className={`rounded-lg border px-4 py-1.5 text-sm ${
                    exercises === true ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white'
                  }`}
                >
                  {t('reg.yes')}
                </button>
                <button
                  type="button"
                  onClick={() => setExercises(false)}
                  className={`rounded-lg border px-4 py-1.5 text-sm ${
                    exercises === false ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white'
                  }`}
                >
                  {t('reg.no')}
                </button>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
              {t('auth.available')}
            </label>
          </>
        ) : null}

        {step === 3 ? (
          <>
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
            ) : (
              <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">✓ {t('reg.phoneVerified')}</p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="reg-email">{t('auth.email')}</Label>
              <Input
                id="reg-email"
                dir="ltr"
                inputMode="email"
                placeholder="name@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-2 rounded-lg bg-gray-50 p-3 text-sm">
              <p className="font-medium text-gray-700">{t('reg.review')}</p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-gray-600">
                <span>{t('auth.name')}</span>
                <span className="font-medium text-gray-800">{name || '—'}</span>
                <span>{t('auth.bloodGroup')}</span>
                <span className="font-bold text-red-600">{blood || '—'}</span>
                <span>{t('donors.district')}</span>
                <span className="font-medium text-gray-800">
                  {locName((districts.data?.items ?? []).find((d) => d.id === districtId)) || '—'}
                </span>
                <span>{t('donors.upazila')}</span>
                <span className="font-medium text-gray-800">
                  {locName((upazilas.data?.items ?? []).find((u) => u.id === upazilaId)) || '—'}
                </span>
              </div>
            </div>

            <div className="space-y-2 border-t pt-3 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={consentPrivacy} onChange={(e) => setConsentPrivacy(e.target.checked)} />
                {t('auth.privacy')}
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={consentListing}
                  onChange={(e) => setConsentListing(e.target.checked)}
                />
                {t('auth.donorListing')}
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={consentNotifications}
                  onChange={(e) => setConsentNotifications(e.target.checked)}
                />
                {t('auth.notifications')}
              </label>
              <p className="text-xs text-gray-500">{t('reg.policyVersion', { version: POLICY_VERSION })}</p>
            </div>
          </>
        ) : null}

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <div className="flex gap-2 border-t pt-3">
          {step > 1 ? (
            <Button variant="outline" className="flex-1" size="lg" onClick={back} disabled={busy}>
              {t('reg.back')}
            </Button>
          ) : null}
          {step < 3 ? (
            <Button className="flex-1" size="lg" onClick={next}>
              {t('reg.next')}
            </Button>
          ) : (
            <Button className="flex-1" size="lg" onClick={submit} disabled={busy}>
              {t('auth.submit')}
            </Button>
          )}
        </div>

        <p className="text-center text-sm text-gray-600">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-semibold text-red-600 hover:underline">
            {t('auth.loginNow')}
          </Link>
        </p>
      </Card>
    </div>
  );
}
