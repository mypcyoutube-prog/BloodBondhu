import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSeo } from '@/lib/seo';
import { Button } from '@/components/ui';

export function NotFoundPage() {
  const { t } = useTranslation();
  useSeo({ title: `404 — BloodBD`, path: '/404', noindex: true });
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center">
      <p className="text-5xl font-bold text-primary">404</p>
      <p className="text-gray-500">{t('common.notFound')}</p>
      <Link to="/">
        <Button>{t('common.backHome')}</Button>
      </Link>
    </div>
  );
}
