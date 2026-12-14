import * as React from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Table, Th, Td, Skeleton } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from './EmptyState';

export interface ServerPagination {
  page: number;
  limit: number;
  total: number;
}

export function DataTable<T>({
  columns,
  data,
  loading,
  pagination,
  onPageChange,
  emptyTitle,
  enableSelection,
  selectedIds,
  onSelectedIdsChange,
  getRowId,
}: {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  loading?: boolean;
  pagination?: ServerPagination;
  onPageChange?: (page: number) => void;
  emptyTitle: string;
  enableSelection?: boolean;
  selectedIds?: Set<number>;
  onSelectedIdsChange?: (ids: Set<number>) => void;
  getRowId: (row: T) => number;
}) {
  const { t } = useTranslation();

  const rowSelection = React.useMemo(() => {
    const rs: Record<string, boolean> = {};
    selectedIds?.forEach((id) => {
      rs[String(id)] = true;
    });
    return rs;
  }, [selectedIds]);

  const table = useReactTable({
    data,
    columns,
    state: enableSelection ? { rowSelection } : undefined,
    enableRowSelection: enableSelection,
    getRowId: (row) => String(getRowId(row)),
    onRowSelectionChange: (updater) => {
      if (!selectedIds || !onSelectedIdsChange) return;
      const next = typeof updater === 'function' ? updater(rowSelection) : updater;
      const ids = new Set<number>();
      for (const [k, v] of Object.entries(next)) {
        if (v) ids.add(Number(k));
      }
      onSelectedIdsChange(ids);
    },
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
  });

  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / pagination.limit)) : 1;

  if (!loading && data.length === 0) {
    return <EmptyState title={emptyTitle} />;
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border">
        <Table>
          <thead className="border-b bg-muted/50">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <Th key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </Th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={`sk-${i}`}>
                    <Td colSpan={columns.length}>
                      <Skeleton className="h-6 w-full" />
                    </Td>
                  </tr>
                ))
              : table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="border-b transition-colors hover:bg-muted/40">
                    {row.getVisibleCells().map((cell) => (
                      <Td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</Td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </Table>
      </div>
      {pagination && pagination.total > 0 ? (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {t('common.page')} {pagination.page} / {totalPages} — {pagination.total} {t('common.records')}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange?.(pagination.page - 1)}
              aria-label={t('common.prev')}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= totalPages}
              onClick={() => onPageChange?.(pagination.page + 1)}
              aria-label={t('common.next')}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
