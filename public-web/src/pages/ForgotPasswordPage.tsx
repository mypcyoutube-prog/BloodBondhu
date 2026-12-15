import * as React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/authApi';
import { useAppConfigQuery } from '@/api/publicApi';
import { Button, Card, Input, Label } from '@/components/ui';
import { errMessage, errCode } from '@/api/baseApi';

/*
 * Password reset needs the SMS OTP system (admin Settings > otp_enabled).
 * When it is off we show a "contact support" message — the owner can then
 * issue a temporary password from the admin panel.
 */
export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { data: appConfig } = useAppConfigQuery();
  const otpEnabled = appConfig?.otp_enabled === true;

  const [step, setStep] = React.useState<'phone' | 'reset' | 'done'>('phone');
  const [phone, setPhone] = React.useState('');
  const [code, setCode] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const [forgot] = authApi.useForgotPasswordMutation();
  const [reset] = authApi.useResetPasswordMutation();

  const digits = phone.replace(/\D/g, '');
  const phoneValid = /^(?:8801|01)[3-9]\d{8}$/.test(digits);
  const passwordValid = newPassword.length >= 8 && /[a-zA-Z]/.test(newPassword) && /\d/.test(newPassword);

  const sendCode = async () => {
    setError(null);
    if (!phoneValid) {
      setError(t('auth.phoneInvalid'));
      return;
    }
    setBusy(true);
    try {
      await forgot({ phone: phone.trim() }).unwrap();
      setStep('reset');
    } catch (e) {
      if (errCode(e) === 'otp_disabled') {
        setError(t('auth.resetDisabled'));
      } else if (errCode(e) === 'sms_not_configured') {
        setError(t('auth.smsNotConfigured'));
      } else {
        setError(errMessage(e));
      }
    } finally {
      setBusy(false);
    }
  };

  const doReset = async () => {
    setError(null);
    if (!passwordValid) {
      setError(t('auth.passwordRule'));
      return;
    }
    if (newPassword !== confirm) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    try {
      await reset({ phone: phone.trim(), code, new_password: newPassword }).unwrap();
      setStep('done');
    } catch (e) {
      if (errCode(e) === 'otp_invalid') setError(t('auth.otpWrong'));
      else if (errCode(e) === 'otp_expired') setError(t('auth.otpWrong'));
      else setError(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm">
      <Card className="space-y-4 p-6">
        <div className="text-center">
          <h1 className="text-xl font-bold">{t('auth.forgotTitle')}</h1>
          <p className="mt-1 text-sm text-gray-500">{t('auth.forgotHint')}</p>
        </div>

        {step === 'phone' ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="fp-phone">{t('auth.phone')}</Label>
              <Input
                id="fp-phone"
                dir="ltr"
                inputMode="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendCode()}
              />
            </div>
            <Button className="w-full" size="lg" onClick={sendCode} disabled={busy}>
              {t('auth.sendCode')}
            </Button>
          </div>
        ) : step === 'reset' ? (
          <div className="space-y-3">
            <p className="text-center text-sm text-gray-500" dir="ltr">{phone}</p>
            <div className="space-y-1.5">
              <Label htmlFor="fp-code">{t('auth.otp')}</Label>
              <Input
                id="fp-code"
                dir="ltr"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fp-new">{t('auth.newPassword')}</Label>
              <Input
                id="fp-new"
                type="password"
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <p className="text-xs text-gray-500">{t('auth.passwordRule')}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fp-confirm">{t('auth.passwordConfirm')}</Label>
              <Input
                id="fp-confirm"
                type="password"
                dir="ltr"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && doReset()}
              />
            </div>
            <Button className="w-full" size="lg" onClick={doReset} disabled={busy || code.length < 6}>
              {t('auth.resetNow')}
            </Button>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <p className="text-sm">{t('auth.resetDone')}</p>
            <Link to="/login">
              <Button className="w-full" size="lg">{t('auth.loginNow')}</Button>
            </Link>
          </div>
        )}

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {!otpEnabled && step === 'phone' ? (
          <p className="text-xs text-gray-500">{t('auth.resetNeedsOtp')}</p>
        ) : null}
        <p className="text-center text-sm">
          <Link to="/login" className="font-semibold text-primary hover:underline">
            {t('auth.backToLogin')}
          </Link>
        </p>
      </Card>
    </div>
  );
}
