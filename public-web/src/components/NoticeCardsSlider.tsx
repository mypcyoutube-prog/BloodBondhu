import { useEffect, useMemo, useState } from 'react';
import { useNoticesQuery, type PublicNotice } from '@/api/publicApi';
import { NoticeCard } from './NoticeCard';
import { EmptyState, Skeleton } from './ui';
import { useTranslation } from 'react-i18next';

const PER_PAGE = 3;
const ROTATE_MS = 5000;
const SLIDE_MS = 600;

export function NoticeCardsSlider({ lang }: { lang: string }) {
  const { t } = useTranslation();
  const { data, isLoading } = useNoticesQuery({ display: 'none', limit: 12 });
  const items: PublicNotice[] = (data?.items ?? []).filter(
    (n) => !n.display_mode || n.display_mode === 'none'
  );

  const pages = useMemo(() => {
    const out: PublicNotice[][] = [];
    for (let i = 0; i < items.length; i += PER_PAGE) {
      out.push(items.slice(i, i + PER_PAGE));
    }
    return out;
  }, [items]);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (pages.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % pages.length);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [pages.length]);

  useEffect(() => {
    if (index >= pages.length) setIndex(0);
  }, [pages.length, index]);

  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: PER_PAGE }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full" />
        ))}
      </div>
    );
  }

  if (pages.length === 0) return <EmptyState title={t('notices.empty')} />;

  return (
    <div>
      <div className="overflow-hidden">
        <div
          className="flex"
          style={{
            transform: `translateX(-${index * 100}%)`,
            transition: `transform ${SLIDE_MS}ms ease`
          }}
        >
          {pages.map((page, pi) => (
            <div
              key={pi}
              className="grid w-full shrink-0 gap-3 sm:grid-cols-3"
              aria-hidden={pi !== index}
            >
              {page.map((n) => (
                <NoticeCard key={n.id} notice={n} lang={lang} linkTo={`/notices/${n.id}`} compact />
              ))}
            </div>
          ))}
        </div>
      </div>
      {pages.length > 1 ? (
        <div className="mt-3 flex justify-center gap-1.5">
          {pages.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 w-1.5 rounded-full ${i === index ? 'bg-primary' : 'bg-gray-300'}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
