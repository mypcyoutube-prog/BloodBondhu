import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope, toQuery, type Paginated } from './baseApi';

export interface DeleteRequestRow {
  id: number;
  target_type: 'blood_request' | 'user' | 'hospital' | 'event';
  target_id: number;
  reason: string;
  status: string;
  requested_by: number;
  requester_name?: string | null;
  district_bn: string | null;
  district_en: string | null;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: number | null;
  review_note?: string | null;
  target_label?: string | null;
}

export const deleteRequestsApi = createApi({
  reducerPath: 'deleteRequestsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['DeleteRequests'],
  endpoints: (builder) => ({
    list: builder.query<Paginated<DeleteRequestRow>, { status?: string; page?: number; limit?: number }>({
      query: (params) => ({
        url: `/admin/delete-requests${toQuery(params)}`,
        transformResponse: transformEnvelope<Paginated<DeleteRequestRow>>,
      }),
      providesTags: ['DeleteRequests'],
    }),
    approve: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/delete-requests/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['DeleteRequests'],
    }),
    reject: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({
        url: `/admin/delete-requests/${id}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['DeleteRequests'],
    }),
  }),
});

export const { useListQuery, useApproveMutation, useRejectMutation } = deleteRequestsApi;
