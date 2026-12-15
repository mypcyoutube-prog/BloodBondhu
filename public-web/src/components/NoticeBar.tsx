import { Link } from 'react-router-dom';
import { Megaphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNoticesQuery, type PublicNotice } from '@/api/publicApi';

export function NoticeBannerBar() {
  const { data } = useNoticesQuery({ display: 'banner', limit: 10 });
  const items = (data?.items ?? []).slice(0, 10);
  if (items.length === 0) return null;

  return (
    <div className="divide-y divide-primary-100 overflow-hidden rounded-xl border border-primary-100 bg-gradient-to-r from-primary-50 to-white">
      {items.map((notice: PublicNotice) => (
        <Link
          key={notice.id}
          to={`/notices/${notice.id}`}
          className="notice-banner-slide flex items-center gap-3 px-4 py-2.5 hover:bg-primary-50"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-white">
            <Megaphone className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-800 hover:text-primary">
            {notice.title}
          </span>
        </Link>
      ))}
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
