import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';

export function NoAccessScreen() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-muted/40 p-6 text-center">
      <ShieldAlert className="h-12 w-12 text-destructive" aria-hidden="true" />
      <h1 className="text-xl font-bold">{t('auth.noAccess')}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">{t('auth.noAccessHint')}</p>
    </div>
  );
}
