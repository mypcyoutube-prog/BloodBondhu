import { useTranslation } from 'react-i18next';
import { useSeo } from '@/lib/seo';
import { Card } from '@/components/ui';

export function AboutPage() {
  const { t } = useTranslation();
  useSeo({ title: `${t('nav.about')} — BloodBD`, description: t('footer.rights'), path: '/about' });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold">{t('nav.about')}</h1>
      <Card className="space-y-3 p-6 text-sm text-gray-600">
        <p>{t('home.heroSubtitle')}</p>
        <p>
          Email: <a className="text-primary hover:underline" href="mailto:support@bloodbd.example">support@bloodbd.example</a>
        </p>
        <p>Facebook: <a className="text-primary hover:underline" href="https://facebook.com/" rel="noopener">BloodBD page</a></p>
      </Card>
    </div>
  );
}
