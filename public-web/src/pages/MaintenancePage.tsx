import { useTranslation } from 'react-i18next';
import { useSeo } from '@/lib/seo';

export function MaintenancePage({ message }: { message?: string }) {
  const { t } = useTranslation();
  useSeo({ title: 'BloodBD', description: t('common.maintenance'), noindex: true });
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <p className="text-4xl">🩸</p>
      <p className="max-w-md text-gray-600">{message || t('common.maintenance')}</p>
    </div>
  );
}
