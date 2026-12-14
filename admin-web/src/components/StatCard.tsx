import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  icon,
  tone = 'default',
  loading,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  tone?: 'default' | 'danger' | 'warning' | 'success';
  loading?: boolean;
}) {
  const toneRing = {
    default: 'text-primary',
    danger: 'text-red-600',
    warning: 'text-amber-600',
    success: 'text-green-600',
  }[tone];
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-4">
        {icon ? <div className={cn('shrink-0', toneRing)}>{icon}</div> : null}
        <div className="min-w-0">
          <div className="truncate text-xs font-medium text-muted-foreground">{label}</div>
          <div className="mt-1 text-2xl font-bold">
            {loading ? <Skeleton className="h-7 w-16" /> : value}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
