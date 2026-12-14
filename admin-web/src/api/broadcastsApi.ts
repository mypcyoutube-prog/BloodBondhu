import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope, toQuery, type Paginated } from './baseApi';

export interface BroadcastRow {
  id: number;
  title: string;
  body: string;
  scope_type: string;
  scope_id: number | null;
  blood_group: string | null;
  status: string;
  recipient_count: number | null;
  sent_by: number | null;
  sender_name?: string | null;
  created_at: string;
}

export const broadcastsApi = createApi({
  reducerPath: 'broadcastsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Broadcasts', 'PendingBroadcasts'],
  endpoints: (builder) => ({
    list: builder.query<Paginated<BroadcastRow>, { status?: string; page?: number; limit?: number }>({
      query: (params) => ({
        url: `/admin/broadcasts${toQuery(params)}`,
        transformResponse: transformEnvelope<Paginated<BroadcastRow>>,
      }),
      providesTags: ['Broadcasts'],
    }),
    pending: builder.query<{ items: BroadcastRow[] }, void>({
      query: () => ({
        url: '/admin/broadcasts/pending',
        transformResponse: transformEnvelope<{ items: BroadcastRow[] }>,
      }),
      providesTags: ['PendingBroadcasts'],
    }),
    create: builder.mutation<BroadcastRow, {
      title: string;
      body: string;
      scope_type: string;
      scope_id?: number;
      blood_group?: string;
    }>({
      query: (body) => ({ url: '/admin/broadcasts', method: 'POST', body }),
      invalidatesTags: ['Broadcasts', 'PendingBroadcasts'],
    }),
    approve: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/broadcasts/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['Broadcasts', 'PendingBroadcasts'],
    }),
    reject: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({
        url: `/admin/broadcasts/${id}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Broadcasts', 'PendingBroadcasts'],
    }),
  }),
});

export const {
  useListQuery,
  usePendingQuery,
  useCreateMutation,
  useApproveMutation,
  useRejectMutation,
} = broadcastsApi;
