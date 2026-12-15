import * as React from 'react';
import { Link } from 'react-router-dom';
import { Megaphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNoticesQuery, type PublicNotice } from '@/api/publicApi';

const BANNER_ROTATE_MS = 5000;

export function NoticeBannerBar() {
  const { data } = useNoticesQuery({ display: 'banner', limit: 10 });
  const items = (data?.items ?? []).slice(0, 10);
  const [index, setIndex] = React.useState(0);
  const [slideKey, setSlideKey] = React.useState(0);

  React.useEffect(() => {
    if (items.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % items.length);
    }, BANNER_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [items.length]);

  React.useEffect(() => {
    setSlideKey((k) => k + 1);
  }, [index]);

  if (items.length === 0) return null;
  const notice = items[index % items.length];

  return (
    <div className="overflow-hidden rounded-xl border border-primary-100 bg-gradient-to-r from-primary-50 to-white">
      <div key={slideKey} className="notice-banner-slide flex items-center gap-3 px-4 py-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-white">
          <Megaphone className="h-4 w-4" />
        </span>
        <Link
          to={`/notices/${notice.id}`}
          className="min-w-0 flex-1 truncate text-sm font-medium text-gray-800 hover:text-primary"
        >
          {notice.title}
        </Link>
        {items.length > 1 ? (
          <div className="flex shrink-0 gap-1">
            {items.map((n: PublicNotice, i: number) => (
              <span
                key={n.id}
                className={`h-1.5 w-1.5 rounded-full ${i === index ? 'bg-primary' : 'bg-gray-300'}`}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function NoticeTicker() {
  const { t } = useTranslation();
  const { data } = useNoticesQuery({ display: 'ticker', limit: 10 });
  const items = data?.items ?? [];
  if (items.length === 0) return null;
  const text = items.map((n) => n.title).join('   ●   ');

  return (
    <div className="flex items-stretch overflow-hidden rounded-xl border bg-white">
      <div className="flex shrink-0 items-center gap-2 bg-primary px-4 text-sm font-semibold text-white">
        <Megaphone className="h-4 w-4" />
        {t('home.noticesTitle')}
      </div>
      <div className="min-w-0 flex-1 overflow-hidden py-2">
        <Link to="/notices" className="notice-ticker-text block whitespace-nowrap text-sm text-gray-700 hover:text-primary">
          {text}
        </Link>
      </div>
    </div>
  );
}
