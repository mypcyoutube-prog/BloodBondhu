import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Facebook, MessageCircle } from 'lucide-react';
import { useNoticesQuery } from '@/api/publicApi';
import { useSeo } from '@/lib/seo';
import { SITE_URL } from '@/lib/constants';
import { sanitizeMultiline, sanitizeText } from '@/lib/sanitize';
import { Button, EmptyState, Skeleton } from '@/components/ui';
import { noticeDateLabel } from '@/components/NoticeCard';

export function NoticeDetailPage() {
  const { id } = useParams();
  const noticeId = Number(id);
  const { t, i18n } = useTranslation();
  const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
  const { data, isLoading } = useNoticesQuery({ limit: 50 });

  const notice = (data?.items ?? []).find((n) => n.id === noticeId);
  const expired =
    notice?.expires_at != null && new Date(notice.expires_at).getTime() < Date.now();
  const title = notice ? sanitizeText(notice.title, 120) : t('notices.title');
  const body = notice ? sanitizeMultiline(notice.body) : '';

  useSeo({
    title: `${title} — BloodBD`,
    description: body.slice(0, 160),
    path: `/notices/${noticeId}`,
    ogType: 'article',
    ogImage: notice?.image_url ?? undefined,
    noindex: !notice || expired
  });

  if (isLoading) {
    return <Skeleton className="h-48 w-full" />;
  }
  if (!notice || expired) {
    return (
      <div className="space-y-4">
        <EmptyState title={t('notices.empty')} />
        <div className="text-center">
          <Link to="/notices">
            <Button variant="outline">{t('notices.viewAll')}</Button>
          </Link>
        </div>
      </div>
    );
  }

  const shareText = `${title}\n\n${body.slice(0, 200)}\n${SITE_URL}/notices/${notice.id}`;
  const shareUrl = `${SITE_URL}/notices/${notice.id}`;

  return (
    <article className="mx-auto max-w-2xl space-y-4" data-testid="notice-detail">
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium">
          {t(`notices.type_${notice.type}`)}
        </span>
        <span>{t(`notices.scope_${notice.scope_level}`, notice.scope_level)}</span>
        <span>·</span>
        <span>{noticeDateLabel(notice.starts_at, lang)}</span>
      </div>
      <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
      {notice.image_url ? (
        <img
          src={notice.image_url}
          alt={title}
          className="max-h-80 w-full rounded-xl object-cover"
          loading="lazy"
        />
      ) : null}
      <div className="whitespace-pre-line text-gray-700">{body}</div>
      <div className="flex gap-2 pt-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
          target="_blank"
          rel="noopener"
        >
          <Button variant="outline" size="default">
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </Button>
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
          target="_blank"
          rel="noopener"
        >
          <Button variant="outline" size="default">
            <Facebook className="h-4 w-4" />
            Facebook
          </Button>
        </a>
      </div>
      <div className="pt-2">
        <Link to="/notices" className="text-sm text-primary hover:underline">
          ← {t('notices.viewAll')}
        </Link>
      </div>
    </article>
  );
}
