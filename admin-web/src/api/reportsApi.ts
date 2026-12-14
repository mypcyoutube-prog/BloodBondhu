import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope, toQuery, type Paginated } from './baseApi';

export interface ReportRow {
  id: number;
  target_type: 'blood_request' | 'user' | 'hospital' | 'event';
  target_id: number;
  reason: string;
  status: string;
  reporter_id: number;
  reporter_name?: string | null;
  district_bn: string | null;
  district_en: string | null;
  created_at: string;
  reviewed_at: string | null;
  review_note?: string | null;
}

export const reportsApi = createApi({
  reducerPath: 'reportsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Reports'],
  endpoints: (builder) => ({
    list: builder.query<Paginated<ReportRow>, { status?: string; page?: number; limit?: number }>({
      query: (params) => ({
        url: `/admin/reports${toQuery(params)}`,
        transformResponse: transformEnvelope<Paginated<ReportRow>>,
      }),
      providesTags: ['Reports'],
    }),
    review: builder.mutation<void, { id: number; action: string; note?: string }>({
      query: ({ id, action, note }) => ({
        url: `/admin/reports/${id}/review`,
        method: 'POST',
        body: { action, note },
      }),
      invalidatesTags: ['Reports'],
    }),
  }),
});

export const { useListQuery, useReviewMutation } = reportsApi;
