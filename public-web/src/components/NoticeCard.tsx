import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CalendarDays, Megaphone, Pin, ShieldAlert } from 'lucide-react';
import type { PublicNotice } from '@/api/publicApi';
import { Card } from '@/components/ui';
import { sanitizeText } from '@/lib/sanitize';

const TYPE_STYLE: Record<PublicNotice['type'], { chip: string; icon: React.ReactNode }> = {
  urgent: {
    chip: 'bg-red-100 text-red-700',
    icon: <AlertTriangle className="h-3.5 w-3.5" />
  },
  event: {
    chip: 'bg-blue-100 text-blue-700',
    icon: <CalendarDays className="h-3.5 w-3.5" />
  },
  safety: {
    chip: 'bg-orange-100 text-orange-700',
    icon: <ShieldAlert className="h-3.5 w-3.5" />
  },
  general: {
    chip: 'bg-gray-100 text-gray-600',
    icon: <Megaphone className="h-3.5 w-3.5" />
  }
};

export function noticeDateLabel(date: string, lang: string): string {
  return new Date(date).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export function NoticeCard({
  notice,
  lang,
  linkTo,
  compact = false
}: {
  notice: PublicNotice;
  lang: string;
  linkTo: string;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const style = TYPE_STYLE[notice.type] ?? TYPE_STYLE.general;
  const urgent = notice.type === 'urgent';

  return (
    <Link to={linkTo} className="block" data-testid="notice-card">
      <Card
        className={`p-4 transition-shadow hover:shadow-md ${
          urgent ? 'border-l-4 border-l-red-600 bg-red-50' : ''
        }`}
      >
        <div className="mb-1 flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${style.chip}`}>
            {style.icon}
            {t(`notices.type_${notice.type}`)}
          </span>
          <span className="text-xs text-gray-500">
            {t(`notices.scope_${notice.scope_level}`, notice.scope_level)}
          </span>
          {!!notice.is_pinned && <Pin className="ml-auto h-3.5 w-3.5 text-gray-400" />}
        </div>
        <h3 className="truncate font-semibold text-gray-900">{sanitizeText(notice.title, 120)}</h3>
        {!compact && (
          <p className="mt-1 line-clamp-2 text-sm text-gray-600">{sanitizeText(notice.body, 180)}</p>
        )}
        <p className="mt-2 text-xs text-gray-500">{noticeDateLabel(notice.starts_at, lang)}</p>
      </Card>
    </Link>
  );
}
