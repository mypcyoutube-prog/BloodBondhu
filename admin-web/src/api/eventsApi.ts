import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope, toQuery, type Paginated } from './baseApi';

export interface EventRow {
  id: number;
  title: string;
  description: string | null;
  venue: string | null;
  starts_at: string;
  status: string;
  scope_type: string;
  scope_id: number | null;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  union_bn: string | null;
  union_en: string | null;
  created_by: number;
  creator_name?: string | null;
  interest_count: number;
  created_at: string;
}

export interface CreateEventInput {
  title: string;
  description?: string;
  venue?: string;
  starts_at: string;
  district_id?: number;
  upazila_id?: number;
  union_id?: number;
}

export const eventsApi = createApi({
  reducerPath: 'eventsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['AdminEvents', 'PublicEvents'],
  endpoints: (builder) => ({
    adminList: builder.query<
      Paginated<EventRow>,
      { status?: string; days?: number; page?: number; limit?: number }
    >({
      query: (params) => ({
        url: `/admin/events${toQuery(params)}`,
        transformResponse: transformEnvelope<Paginated<EventRow>>,
      }),
      providesTags: ['AdminEvents'],
    }),
    create: builder.mutation<EventRow, CreateEventInput>({
      query: (body) => ({ url: '/admin/events', method: 'POST', body }),
      invalidatesTags: ['AdminEvents'],
    }),
    approve: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/events/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['AdminEvents'],
    }),
    reject: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: `/admin/events/${id}/reject`, method: 'POST', body: { reason } }),
      invalidatesTags: ['AdminEvents'],
    }),
    publicList: builder.query<{ items: EventRow[] }, { district_id?: number; days?: number }>({
      query: (params) => ({
        url: `/events${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: EventRow[] }>,
      }),
      providesTags: ['PublicEvents'],
    }),
    interest: builder.mutation<void, number>({
      query: (id) => ({ url: `/events/${id}/interest`, method: 'POST' }),
      invalidatesTags: ['PublicEvents'],
    }),
  }),
});

export const {
  useAdminListQuery,
  useCreateMutation,
  useApproveMutation,
  useRejectMutation,
  usePublicListQuery,
  useInterestMutation,
} = eventsApi;
