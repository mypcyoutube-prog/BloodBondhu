import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase';
import { authApi } from '@/api/authApi';
import { setSession, setRegistrationToken, setAccessToken } from '@/lib/auth-store';
import { Button, Card, Input, Label } from '@/components/ui';
import { errMessage } from '@/api/baseApi';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = React.useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = React.useState('');
  const [otp, setOtp] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [confirmation, setConfirmation] = React.useState<ConfirmationResult | null>(null);
  const verifierRef = React.useRef<RecaptchaVerifier | null>(null);

  const [verifyToken] = authApi.useVerifyTokenMutation();

  const setupRecaptcha = React.useCallback(() => {
    if (!verifierRef.current) {
      verifierRef.current = new RecaptchaVerifier(getFirebaseAuth(), 'web-recaptcha', { size: 'invisible' });
    }
    return verifierRef.current;
  }, []);

  const sendOtp = async () => {
    setError(null);
    if (!isFirebaseConfigured) {
      setError(t('auth.firebaseNotConfigured'));
      return;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError(t('auth.phone'));
      return;
    }
    setBusy(true);
    try {
      const verifier = setupRecaptcha();
      const e164 = `+880${digits.replace(/^0+/, '')}`;
      setConfirmation(await signInWithPhoneNumber(getFirebaseAuth(), e164, verifier));
      setStep('otp');
    } catch (e) {
      setError(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async () => {
    if (!confirmation) return;
    setError(null);
    setBusy(true);
    try {
      const cred = await confirmation.confirm(otp);
      const idToken = await cred.user.getIdToken();
      const result = await verifyToken({ idToken, deviceInfo: 'public-web' }).unwrap();
      if (result.isNewUser || !result.user) {
        if (result.registrationToken) {
          setRegistrationToken(result.registrationToken);
          navigate('/register');
          return;
        }
        setError(t('common.error'));
        return;
      }
      setSession({
        user: result.user,
        accessToken: result.accessToken ?? '',
        refreshToken: result.refreshToken ?? ''
      });
      navigate('/account');
    } catch (e) {
      setError(errMessage(e));
    } finally {
      setBusy(false);
    }
  };

  void setAccessToken;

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
            <div className="space-y-1.5">
              <Label htmlFor="login-otp">{t('auth.otp')}</Label>
              <Input
                id="login-otp"
                dir="ltr"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && verifyOtp()}
              />
            </div>
            <Button className="w-full" size="lg" onClick={verifyOtp} disabled={busy || otp.length < 6}>
              {t('auth.verify')}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setStep('phone')}>
              {t('auth.sendOtp')}
            </Button>
          </div>
        )}
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <div id="web-recaptcha" />
      </Card>
    </div>
  );
}
