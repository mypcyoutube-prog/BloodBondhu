import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { useSeo } from '@/lib/seo';
import { API_BASE_URL } from '@/lib/constants';
import { Button, Card, Input, Label } from '@/components/ui';

type Step = 'phone' | 'otp' | 'done';

export function DeleteAccountPage() {
  const { t } = useTranslation();
  const [phone, setPhone] = React.useState('');
  const [otp, setOtp] = React.useState('');
  const [step, setStep] = React.useState<Step>('phone');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  useSeo({ title: `${t('deleteAccount.title')} — BloodBD`, path: '/delete-account' });

  const errorCode = (body: unknown): string =>
    body && typeof body === 'object' && 'error' in body
      ? String((body as { error?: { code?: string } }).error?.code ?? '')
      : '';

  const requestOtp = async () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/public/delete-account/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: `+880${digits.replace(/^0+/, '')}` })
      });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        setStep('otp');
      } else if (errorCode(body) === 'deletion_contact_support') {
        setError(t('deleteAccount.support'));
      } else if (errorCode(body) === 'otp_daily_limit' || errorCode(body) === 'otp_cooldown') {
        setError(t('deleteAccount.otpLimit'));
      } else {
        setError(t('common.error'));
      }
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10 || otp.trim().length < 4) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/public/delete-account/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: `+880${digits.replace(/^0+/, '')}`,
          otp: otp.trim()
        })
      });
      if (res.ok) {
        setStep('done');
      } else {
        setError(t('deleteAccount.otpInvalid'));
      }
    } catch {
      setError(t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t('deleteAccount.title')}</h1>
      <Card className="space-y-4 p-6 text-sm text-gray-600">
        <p>{t('deleteAccount.p1')}</p>
        <p>{t('deleteAccount.p2')}</p>
        {step === 'done' ? (
          <p className="font-medium text-green-700">{t('deleteAccount.successLong')}</p>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="del-phone">{t('deleteAccount.phone')}</Label>
              <Input
                id="del-phone"
                dir="ltr"
                inputMode="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                disabled={step === 'otp'}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            {step === 'otp' ? (
              <div className="space-y-1.5">
                <Label htmlFor="del-otp">{t('deleteAccount.otp')}</Label>
                <Input
                  id="del-otp"
                  dir="ltr"
                  inputMode="numeric"
                  placeholder="••••••"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />
              </div>
            ) : null}
            {error ? <p className="text-red-600">{error}</p> : null}
            {step === 'phone' ? (
              <Button onClick={requestOtp} disabled={busy}>
                {t('deleteAccount.submit')}
              </Button>
            ) : (
              <Button onClick={confirm} disabled={busy}>
                {t('deleteAccount.confirm')}
              </Button>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
