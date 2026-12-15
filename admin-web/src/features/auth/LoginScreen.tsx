import * as React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { authApi, useAdminLoginMutation, useVerifyTwoFactorMutation } from '@/api/authApi';
import { setSession, type AdminRoleRow } from '@/lib/auth-store';
import { highestRole } from '@/lib/permissions';
import { extractErrorMessage, extractErrorCode } from '@/api/baseApi';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

export function LoginScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = React.useState<'phone' | 'otp' | '2fa'>('phone');
  const [mode, setMode] = React.useState<'otp' | 'password'>('password');
  const [password, setPassword] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [otp, setOtp] = React.useState('');
  const [loginToken, setLoginToken] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [confirmation, setConfirmation] = React.useState<ConfirmationResult | null>(null);
  const [otpEnabled, setOtpEnabled] = React.useState(false);
  const [verifyToken] = authApi.useVerifyTokenMutation();
  const [otpRequest] = authApi.useOtpRequestMutation();
  const [otpVerify] = authApi.useOtpVerifyMutation();
  const [devLogin] = authApi.useDevLoginMutation();
  const [adminLogin] = useAdminLoginMutation();
  const [verifyTwoFactor] = useVerifyTwoFactorMutation();
  const devMode = import.meta.env.VITE_DEV_LOGIN === '1';

  React.useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE_URL}/public/app-config`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.data?.otp_enabled === true) setOtpEnabled(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const verifierRef = React.useRef<RecaptchaVerifier | null>(null);

  const setupRecaptcha = React.useCallback(() => {
    if (!verifierRef.current) {
      verifierRef.current = new RecaptchaVerifier(getFirebaseAuth(), 'recaptcha-container', {
        size: 'invisible',
      });
    }
    return verifierRef.current;
  }, []);

  const enterAdmin = React.useCallback(
    async (
      accessToken: string,
      refreshToken: string,
      user: NonNullable<Parameters<typeof setSession>[0]['user']>,
      fallbackRoles: AdminRoleRow[] = []
    ) => {
      let roles: AdminRoleRow[] = fallbackRoles;
      try {
        const res = await fetch(`${import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1'}/roles/my`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (res.ok) {
          const json = await res.json();
          roles = json?.data ?? fallbackRoles;
        }
      } catch {
        roles = fallbackRoles;
      }
      const activeRoles = roles.filter((r) => r.status === 'active');
      if (highestRole(activeRoles.map((r) => r.role)) === null) {
        setError(t('auth.noAccess'));
        return;
      }
      setSession({ user, accessToken, refreshToken, roles });
      const from = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(from, { replace: true });
    },
    [navigate, location.state, t]
  );

  const otpFriendlyError = (e: unknown): string => {
    const code = extractErrorCode(e);
    if (code === 'otp_disabled') return t('auth.otpDisabled');
    if (code === 'sms_not_configured') return t('auth.smsNotConfigured');
    if (code === 'otp_invalid') return t('auth.otpWrong');
    if (code === 'email_not_configured' || code === 'email_send_failed') return t('auth.smsNotConfigured');
    return extractErrorMessage(e) ?? t('common.error');
  };

  const sendOtp = async () => {
    setError(null);
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError(t('auth.phonePlaceholder'));
      return;
    }
    setBusy(true);
    try {
      if (otpEnabled) {
        await otpRequest({ phone: phone.trim() }).unwrap();
        setStep('otp');
        return;
      }
      if (!isFirebaseConfigured) {
        setError(t('auth.firebaseNotConfigured'));
        return;
      }
      const verifier = setupRecaptcha();
      const e164 = `+880${digits.replace(/^0+/, '')}`;
      const conf = await signInWithPhoneNumber(getFirebaseAuth(), e164, verifier);
      setConfirmation(conf);
      setStep('otp');
    } catch (e) {
      setError(otpFriendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const passwordLoginHandler = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await adminLogin({ phone: phone.trim(), password }).unwrap();
      if (result.otp_required && result.login_token) {
        setLoginToken(result.login_token);
        setOtp('');
        setStep('2fa');
        return;
      }
      if (!result.user || !result.accessToken || !result.refreshToken) {
        setError(t('auth.noAccess'));
        return;
      }
      await enterAdmin(result.accessToken, result.refreshToken, result.user, (result.roles as AdminRoleRow[]) ?? []);
    } catch (e) {
      setError(extractErrorMessage(e) ?? t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const verify2faHandler = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await verifyTwoFactor({ login_token: loginToken, code: otp, deviceInfo: 'admin-web' }).unwrap();
      if (!result.user || !result.accessToken || !result.refreshToken) {
        setError(t('auth.noAccess'));
        return;
      }
      await enterAdmin(result.accessToken, result.refreshToken, result.user, (result.roles as AdminRoleRow[]) ?? []);
    } catch (e) {
      setError(otpFriendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const devLoginHandler = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await devLogin({ phone: phone.trim() }).unwrap();
      if (!result.user || !result.accessToken || !result.refreshToken) {
        setError(t('auth.noAccess'));
        return;
      }
      await enterAdmin(result.accessToken, result.refreshToken, result.user, (result.roles as AdminRoleRow[]) ?? []);
    } catch (e) {
      setError(extractErrorMessage(e) ?? t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async () => {
    setError(null);
    setBusy(true);
    try {
      if (otpEnabled) {
        const result = await otpVerify({ phone: phone.trim(), code: otp, deviceInfo: 'admin-web' }).unwrap();
        if (result.isNewUser || !result.user || !result.accessToken || !result.refreshToken) {
          setError(t('auth.noAccess'));
          return;
        }
        await enterAdmin(
          result.accessToken,
          result.refreshToken,
          result.user,
          (result.roles as AdminRoleRow[]) ?? []
        );
        return;
      }
      if (!confirmation) return;
      const cred = await confirmation.confirm(otp);
      const idToken = await cred.user.getIdToken();
      const result = await verifyToken({ idToken, deviceInfo: 'admin-web' }).unwrap();
      if (result.isNewUser || !result.user || !result.accessToken || !result.refreshToken) {
        setError(t('auth.noAccess'));
        return;
      }
      await enterAdmin(result.accessToken, result.refreshToken, result.user);
    } catch (e) {
      setError(otpFriendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-sm space-y-6 rounded-lg border bg-card p-6 shadow-sm">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-primary">{t('auth.title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('auth.subtitle')}</p>
        </div>

        {step === 'phone' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={mode === 'password' ? 'default' : 'outline'}
                onClick={() => setMode('password')}
              >
                {t('auth.passwordMode')}
              </Button>
              {(otpEnabled || isFirebaseConfigured) && (
                <Button
                  type="button"
                  variant={mode === 'otp' ? 'default' : 'outline'}
                  onClick={() => setMode('otp')}
                >
                  {t('auth.otpMode')}
                </Button>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">{t('auth.phoneLabel')}</Label>
              <Input
                id="phone"
                dir="ltr"
                inputMode="tel"
                placeholder={t('auth.phonePlaceholder')}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (mode === 'password') passwordLoginHandler();
                    else sendOtp();
                  }
                }}
              />
            </div>
            {mode === 'password' ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="password">{t('auth.passwordLabel')}</Label>
                  <Input
                    id="password"
                    type="password"
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && passwordLoginHandler()}
                  />
                </div>
                <Button className="w-full" onClick={passwordLoginHandler} disabled={busy}>
                  {t('auth.login')}
                </Button>
              </>
            ) : (
              <>
                <Button className="w-full" onClick={sendOtp} disabled={busy}>
                  {t('auth.sendOtp')}
                </Button>
                {devMode && (
                  <Button variant="outline" className="w-full" onClick={devLoginHandler} disabled={busy}>
                    {t('auth.devLogin')}
                  </Button>
                )}
              </>
            )}
          </div>
        ) : step === '2fa' ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{t('auth.twofaHint')}</p>
            <div className="space-y-1.5">
              <Label htmlFor="twofa">{t('auth.twofaTitle')}</Label>
              <Input
                id="twofa"
                dir="ltr"
                inputMode="numeric"
                maxLength={8}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && verify2faHandler()}
              />
            </div>
            <Button className="w-full" onClick={verify2faHandler} disabled={busy || otp.length < 4}>
              {busy ? t('auth.verifying') : t('auth.twofaVerify')}
            </Button>
            <Button variant="link" className="w-full" onClick={() => setStep('phone')}>
              {t('auth.back')}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="otp">{t('auth.otpLabel')}</Label>
              <Input
                id="otp"
                dir="ltr"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && verifyOtp()}
              />
            </div>
            <Button className="w-full" onClick={verifyOtp} disabled={busy || otp.length < 6}>
              {busy ? t('auth.verifying') : t('auth.verify')}
            </Button>
            <Button variant="link" className="w-full" onClick={() => setStep('phone')}>
              {t('auth.resend')}
            </Button>
          </div>
        )}

        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div id="recaptcha-container" />
        <button
          type="button"
          className="hidden"
          onClick={() => i18n.changeLanguage(i18n.language.startsWith('bn') ? 'en' : 'bn')}
        >
          lang
        </button>
      </div>
    </div>
  );
}
