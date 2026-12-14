import { useTranslation } from 'react-i18next';
import { Smartphone } from 'lucide-react';
import { useSeo } from '@/lib/seo';
import { PLAY_STORE_URL } from '@/lib/constants';
import { Button, Card } from '@/components/ui';

export function DownloadPage() {
  const { t } = useTranslation();
  useSeo({ title: `${t('download.title')} — BloodBD`, path: '/download' });
  return (
    <div className="mx-auto max-w-md space-y-4 text-center">
      <h1 className="text-2xl font-bold">{t('download.title')}</h1>
      <p className="text-gray-500">{t('download.subtitle')}</p>
      <Card className="flex flex-col items-center gap-4 p-8">
        <Smartphone className="h-10 w-10 text-primary" aria-hidden="true" />
        <a href={PLAY_STORE_URL} rel="noopener">
          <Button size="lg">{t('home.downloadApp')}</Button>
        </a>
        <p className="text-xs text-gray-400">{t('download.qrNote')}</p>
        <img src="/qr.svg" alt="QR code" width={160} height={160} loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
      </Card>
    </div>
  );
}
