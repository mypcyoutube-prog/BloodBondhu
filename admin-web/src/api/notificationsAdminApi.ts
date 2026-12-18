import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, toQuery } from './baseApi';

export interface NotificationLogRow {
  id: number;
  user_id: number;
  user_name: string | null;
  user_phone: string | null;
  type: string;
  title: string;
  body: string | null;
  is_read: number;
  created_at: string;
}

export interface DeliveryStats {
  by_type: { type: string; sent: number; unread: number }[];
  unread_total: number;
  sent_total: number;
  push_capable_users: number;
  push_disabled_users: number;
}

export interface NotificationLogFilters {
  type?: string;
  days?: number;
  page?: number;
  limit?: number;
}

export const notificationsAdminApi = createApi({
  reducerPath: 'notificationsAdminApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['AdminNotificationLog'],
  endpoints: (builder) => ({
    listLog: builder.query<{ items: NotificationLogRow[]; total: number; page: number; limit: number }, NotificationLogFilters | void>({
      query: (filters) => ({
        url: `/admin/notifications${toQuery(filters ?? {})}`,
      }),
      providesTags: ['AdminNotificationLog'],
    }),
    stats: builder.query<DeliveryStats, { days?: number } | void>({
      query: (params) => ({
        url: `/admin/notifications/stats${toQuery(params ?? {})}`,
      }),
      providesTags: ['AdminNotificationLog'],
    }),
    retry: builder.mutation<{ retried: number }, number>({
      query: (id) => ({ url: `/admin/notifications/${id}/retry`, method: 'POST' }),
      invalidatesTags: ['AdminNotificationLog'],
    }),
  }),
});

export const {
  useListLogQuery,
  useStatsQuery,
  useRetryMutation,
} = notificationsAdminApi;
