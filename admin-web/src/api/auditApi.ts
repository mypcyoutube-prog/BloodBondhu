import { baseQueryWithReauth, transformEnvelope, toQuery, type Paginated } from './baseApi';
import { createApi } from '@reduxjs/toolkit/query/react';

export interface AuditLogRow {
  id: number;
  actor_id: number | null;
  actor_type: string;
  action: string;
  target_type: string | null;
  target_id: number | null;
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
  details: string | null;
  ip: string | null;
  created_at: string;
  actor_name?: string | null;
}

export const auditApi = createApi({
  reducerPath: 'auditApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['AuditLogs'],
  endpoints: (builder) => ({
    list: builder.query<
      Paginated<AuditLogRow>,
      {
        actor_id?: number;
        action?: string;
        target_type?: string;
        from?: string;
        to?: string;
        page?: number;
        limit?: number;
      }
    >({
      query: (params) => ({
        url: `/admin/audit-logs${toQuery(params)}`,
        transformResponse: transformEnvelope<Paginated<AuditLogRow>>,
      }),
      providesTags: ['AuditLogs'],
    }),
  }),
});

export async function exportAuditCsv(): Promise<void> {
  const res = await fetch(`${import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1'}/admin/audit-logs/export`, {
    headers: { Authorization: `Bearer ${(await import('@/lib/auth-store')).getAccessToken() ?? ''}` },
  });
  if (!res.ok) throw new Error('export failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const { useListQuery } = auditApi;
