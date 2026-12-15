import * as React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/authApi';
import { useAppConfigQuery } from '@/api/publicApi';
import { setSession, setRegistrationToken } from '@/lib/auth-store';
import { Button, Card, Input, Label } from '@/components/ui';
import { errMessage, errCode } from '@/api/baseApi';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = React.useState<'phone' | 'otp'>('phone');
  const [twofaToken, setTwofaToken] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [identifier, setIdentifier] = React.useState('');
  const [otp, setOtp] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const { data: appConfig, isLoading: configLoading } = useAppConfigQuery();
  const otpEnabled = appConfig?.otp_enabled === true;

  const [otpRequest] = authApi.useOtpRequestMutation();
  const [otpVerify] = authApi.useOtpVerifyMutation();
  const [login] = authApi.useLoginMutation();
  const [verifyTwoFactor] = authApi.useVerifyTwoFactorMutation();

  const otpError = (e: unknown): string => {
    const code = errCode(e);
    if (code === 'otp_disabled') return t('auth.loginDisabled');
    if (code === 'sms_not_configured') return t('auth.smsNotConfigured');
    if (code === 'otp_invalid') return t('auth.otpWrong');
    if (code === 'email_not_configured' || code === 'email_send_failed') return t('auth.smsNotConfigured');
    return errMessage(e);
  };

  const digits = phone.replace(/\D/g, '');
  const phoneValid = digits.length >= 10 && digits.length <= 14;

  const isEmail = identifier.includes('@');
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim());
  const identifierValid = isEmail ? emailValid : phoneValid;

  const sendOtp = async () => {
    setError(null);
    if (!phoneValid) {
      setError(t('auth.phoneInvalid'));
      return;
    }
    setBusy(true);
    try {
      await otpRequest({ phone: phone.trim() }).unwrap();
      setStep('otp');
    } catch (e) {
      setError(otpError(e));
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await otpVerify({ phone: phone.trim(), code: otp, deviceInfo: 'public-web' }).unwrap();
      if (result.isNewUser) {
        if (result.registrationToken) {
          setRegistrationToken(result.registrationToken);
          navigate('/register');
          return;
        }
        setError(t('common.error'));
        return;
      }
      if (!result.user || !result.accessToken) {
        setError(t('common.error'));
        return;
      }
      setSession({
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken ?? ''
      });
      navigate('/');
    } catch (e) {
      setError(otpError(e));
    } finally {
      setBusy(false);
    }
  };

  const passwordLogin = async () => {
    setError(null);
    if (!identifierValid) {
      setError(isEmail ? t('auth.emailInvalid') : t('auth.phoneInvalid'));
      return;
    }
    if (!password) {
      setError(t('auth.passwordRequired'));
      return;
    }
    setBusy(true);
    try {
      const result = await login({ identifier: identifier.trim(), password }).unwrap();
      if (result.otp_required && result.login_token) {
        setTwofaToken(result.login_token);
        setOtp('');
        setError(null);
        return;
      }
      if (!result.user || !result.accessToken) {
        setError(t('common.error'));
        return;
      }
      setSession({
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken ?? ''
      });
      navigate('/');
    } catch (e) {
      const code = errCode(e);
      if (code === 'invalid_credentials') setError(t('auth.invalidCredentials'));
      else if (code === 'account_suspended') setError(t('auth.accountSuspended'));
      else if (code === 'otp_invalid' || code === 'otp_expired') setError(t('auth.otpWrong'));
      else if (code === 'sms_not_configured' || code === 'email_not_configured' || code === 'email_send_failed')
        setError(t('auth.smsNotConfigured'));
      else setError(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (configLoading) {
    return (
      <div className="mx-auto max-w-sm">
        <Card className="space-y-4 p-6">
          <p className="text-center text-sm text-gray-500">{t('common.loading')}</p>
        </Card>
      </div>
    );
  }

  const verifyTwofa = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await verifyTwoFactor({ login_token: twofaToken, code: otp, deviceInfo: 'public-web' }).unwrap();
      if (!result.user || !result.accessToken) {
        setError(t('common.error'));
        return;
      }
      setSession({
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken ?? ''
      });
      navigate('/');
    } catch (e) {
      setError(otpError(e));
    } finally {
      setBusy(false);
    }
  };

  if (!otpEnabled) {
    if (twofaToken) {
      return (
        <div className="mx-auto max-w-sm space-y-4">
          <Card className="space-y-4 p-6">
            <div className="text-center">
              <h1 className="text-xl font-bold">{t('auth.title')}</h1>
              <p className="mt-1 text-sm text-gray-500">{t('auth.twofaHint')}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="login-twofa">{t('auth.twofaTitle')}</Label>
              <Input
                id="login-twofa"
                dir="ltr"
                inputMode="numeric"
                maxLength={8}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => e.key === 'Enter' && verifyTwofa()}
              />
            </div>
            <Button className="w-full" size="lg" onClick={verifyTwofa} disabled={busy || otp.length < 4}>
              {busy ? t('common.loading') : t('auth.twofaVerify')}
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                setTwofaToken('');
                setOtp('');
              }}
            >
              {t('auth.back')}
            </Button>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
          </Card>
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-sm space-y-4">
        <Card className="space-y-4 p-6">
          <div className="text-center">
            <h1 className="text-xl font-bold">{t('auth.title')}</h1>
            <p className="mt-1 text-sm text-gray-500">{t('auth.passwordLoginHint')}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="login-identifier">{t('auth.identifier')}</Label>
            <Input
              id="login-identifier"
              dir="ltr"
              placeholder="01XXXXXXXXX / name@gmail.com"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && passwordLogin()}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="login-password">{t('auth.password')}</Label>
            <Input
              id="login-password"
              type="password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && passwordLogin()}
            />
          </div>
          <Button className="w-full" size="lg" onClick={passwordLogin} disabled={busy}>
            {t('auth.login')}
          </Button>
          <p className="text-center text-sm">
            <Link to="/forgot-password" className="text-primary hover:underline">
              {t('auth.forgotLink')}
            </Link>
          </p>
          <p className="text-center text-sm text-gray-600">
            {t('auth.noAccount')}{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              {t('auth.registerNow')}
            </Link>
          </p>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-sm space-y-6">
      <Card className="space-y-4 p-6">
        <div className="text-center">
          <h1 className="text-xl font-bold">{t('auth.title')}</h1>
          <p className="mt-1 text-sm text-gray-500">{t('auth.subtitle')}</p>
        </div>
        {step === 'phone' ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="login-phone">{t('auth.phone')}</Label>
              <Input
                id="login-phone"
                dir="ltr"
                inputMode="tel"
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendOtp()}
              />
            </div>
            <Button className="w-full" size="lg" onClick={sendOtp} disabled={busy}>
              {t('auth.sendOtp')}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-center text-sm text-gray-500" dir="ltr">
              {phone}
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="login-otp">{t('auth.otp')}</Label>
              <Input
                id="login-otp"
                dir="ltr"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => e.key === 'Enter' && verifyOtp()}
              />
            </div>
            <Button className="w-full" size="lg" onClick={verifyOtp} disabled={busy || otp.length < 6}>
              {t('auth.verify')}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setStep('phone')}>
              {t('auth.changePhone')}
            </Button>
          </div>
        )}
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
      </Card>
    </div>
  );
}
