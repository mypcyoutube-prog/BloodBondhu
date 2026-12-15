import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { useGetQuery, useUpdateMutation, useTestSmsMutation, useTestEmailMutation, type SettingRow } from '@/api/settingsApi';
import { auditApi } from '@/api/auditApi';
import { Card, CardContent, CardHeader, CardTitle, Table, Th, Td } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/card';
import { EmptyState } from '@/components/EmptyState';
import { formatDateTime } from '@/lib/utils';

const BOOLEAN_KEYS = new Set(['broadcast_needs_approval', 'otp_enabled']);
const SECRET_KEYS = new Set(['sms_api_key', 'smtp_pass']);
const NUMBER_KEYS = new Set([
  'otp_length',
  'otp_expiry_minutes',
  'resend_cooldown_seconds',
  'max_verify_attempts',
  'daily_sms_limit_per_phone',
]);

export function SettingsPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useGetQuery();
  const [update, { isLoading: saving }] = useUpdateMutation();
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  const [saved, setSaved] = React.useState(false);
  const [testPhone, setTestPhone] = React.useState('');
  const [testSms, { isLoading: testingSms }] = useTestSmsMutation();
  const [testResult, setTestResult] = React.useState<'sent' | 'failed' | null>(null);
  const [testEmailAddr, setTestEmailAddr] = React.useState('');
  const [testEmail, { isLoading: testingEmail }] = useTestEmailMutation();
  const [testEmailResult, setTestEmailResult] = React.useState<'sent' | 'failed' | null>(null);

  const items = data?.items ?? [];

  React.useEffect(() => {
    if (items.length > 0) {
      const d: Record<string, string> = {};
      items.forEach((s) => {
        d[s.key] = s.value;
      });
      setDraft(d);
    }
  }, [data]);

  const history = auditApi.useListQuery({ action: 'settings.update', limit: 10 });

  const dirty = items.filter((s) => draft[s.key] !== undefined && draft[s.key] !== s.value);

  const save = async () => {
    const settings: Record<string, string> = {};
    dirty.forEach((s) => {
      settings[s.key] = draft[s.key];
    });
    await update({ settings });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const sendTestSms = async () => {
    setTestResult(null);
    try {
      await testSms({ phone: testPhone.trim() }).unwrap();
      setTestResult('sent');
    } catch {
      setTestResult('failed');
    }
    setTimeout(() => setTestResult(null), 5000);
  };

  const sendTestEmail = async () => {
    setTestEmailResult(null);
    try {
      await testEmail({ email: testEmailAddr.trim() }).unwrap();
      setTestEmailResult('sent');
    } catch {
      setTestEmailResult('failed');
    }
    setTimeout(() => setTestEmailResult(null), 5000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('settings.title')}</h1>
        <div className="flex items-center gap-2">
          {saved ? <span className="text-sm text-green-600">{t('settings.saved')}</span> : null}
          <Button onClick={save} disabled={saving || dirty.length === 0}>
            {t('common.save')} ({dirty.length})
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card>
          <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
            {items.map((s: SettingRow) => (
              <div key={s.key} className="space-y-1.5">
                <Label htmlFor={s.key}>
                  {t(`settings.keys.${s.key}`, s.key)}
                  {s.overridden ? (
                    <span className="ml-2 text-xs text-amber-600">{t('settings.override')}</span>
                  ) : (
                    <span className="ml-2 text-xs text-muted-foreground">{t('settings.default')}</span>
                  )}
                </Label>
                {BOOLEAN_KEYS.has(s.key) ? (
                  <select
                    id={s.key}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={draft[s.key] ?? s.value}
                    onChange={(e) => setDraft({ ...draft, [s.key]: e.target.value })}
                  >
                    <option value="true">true</option>
                    <option value="false">false</option>
                  </select>
                ) : (
                  <Input
                    id={s.key}
                    dir="ltr"
                    type={SECRET_KEYS.has(s.key) || NUMBER_KEYS.has(s.key) ? (SECRET_KEYS.has(s.key) ? 'password' : 'number') : 'text'}
                    value={draft[s.key] ?? s.value}
                    onChange={(e) => setDraft({ ...draft, [s.key]: e.target.value })}
                  />
                )}
                {s.updated_at ? (
                  <p className="text-xs text-muted-foreground">{formatDateTime(s.updated_at)}</p>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('settings.testSms')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="test-sms-phone">{t('settings.testSmsPhone')}</Label>
            <Input
              id="test-sms-phone"
              dir="ltr"
              inputMode="tel"
              placeholder="01XXXXXXXXX"
              className="w-56"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
            />
          </div>
          <Button onClick={sendTestSms} disabled={testingSms || testPhone.trim().length < 11}>
            {testingSms ? t('settings.testSmsSending') : t('settings.testSmsSend')}
          </Button>
          {testResult === 'sent' ? (
            <span className="text-sm text-green-600">{t('settings.testSmsSent')}</span>
          ) : null}
          {testResult === 'failed' ? (
            <span className="text-sm text-red-600">{t('settings.testSmsFailed')}</span>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('settings.testEmail')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="test-email">{t('settings.testEmailEmail')}</Label>
            <Input
              id="test-email"
              dir="ltr"
              inputMode="email"
              type="email"
              placeholder="name@example.com"
              className="w-64"
              value={testEmailAddr}
              onChange={(e) => setTestEmailAddr(e.target.value)}
            />
          </div>
          <Button onClick={sendTestEmail} disabled={testingEmail || !testEmailAddr.includes('@')}>
            {testingEmail ? t('settings.testEmailSending') : t('settings.testEmailSend')}
          </Button>
          {testEmailResult === 'sent' ? (
            <span className="text-sm text-green-600">{t('settings.testEmailSent')}</span>
          ) : null}
          {testEmailResult === 'failed' ? (
            <span className="text-sm text-red-600">{t('settings.testEmailFailed')}</span>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('settings.history')}</CardTitle>
        </CardHeader>
        <CardContent>
          {(history.data?.items ?? []).length === 0 ? (
            <EmptyState title={t('settings.history')} />
          ) : (
            <Table>
              <thead className="border-b bg-muted/50">
                <tr>
                  <Th>{t('common.date')}</Th>
                  <Th>{t('auditLogs.details')}</Th>
                </tr>
              </thead>
              <tbody>
                {(history.data?.items ?? []).map((h) => (
                  <tr key={h.id} className="border-b">
                    <Td className="whitespace-nowrap">{formatDateTime(h.created_at)}</Td>
                    <Td className="text-xs" dir="ltr">
                      {h.details}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
