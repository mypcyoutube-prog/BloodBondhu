import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { useSeo } from '@/lib/seo';
import { API_BASE_URL } from '@/lib/constants';
import { Button, Card, Input, Label } from '@/components/ui';

export function DeleteAccountPage() {
  const { t } = useTranslation();
  const [phone, setPhone] = React.useState('');
  const [status, setStatus] = React.useState<'idle' | 'sent' | 'error'>('idle');
  useSeo({ title: `${t('deleteAccount.title')} — BloodBD`, path: '/delete-account' });

  const submit = async () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return;
    try {
      const res = await fetch(`${API_BASE_URL}/public/volunteer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'ACCOUNT_DELETION_REQUEST',
          phone: `+880${digits.replace(/^0+/, '')}`,
          message: 'Web account deletion request'
        })
      });
      setStatus(res.ok ? 'sent' : 'error');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{t('deleteAccount.title')}</h1>
      <Card className="space-y-4 p-6 text-sm text-gray-600">
        <p>{t('deleteAccount.p1')}</p>
        <p>{t('deleteAccount.p2')}</p>
        {status === 'sent' ? (
          <p className="font-medium text-green-700">{t('deleteAccount.success')}</p>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="del-phone">{t('deleteAccount.phone')}</Label>
              <Input id="del-phone" dir="ltr" inputMode="tel" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            {status === 'error' ? <p className="text-red-600">{t('common.error')}</p> : null}
            <Button onClick={submit}>{t('deleteAccount.submit')}</Button>
          </>
        )}
      </Card>
    </div>
  );
}
