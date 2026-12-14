import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope, toQuery, type Paginated } from './baseApi';

export interface AdminRequest {
  id: number;
  patient_name: string | null;
  blood_group: string;
  bags: number;
  hospital_name: string | null;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  union_bn: string | null;
  union_en: string | null;
  status: string;
  is_urgent: number;
  escalated_level: string | null;
  reported: number;
  needed_by: string;
  created_at: string;
  owner_id: number;
  owner_name?: string | null;
  note?: string | null;
  contact_phone?: string | null;
}

export interface RequestFilters {
  status?: string;
  blood_group?: string;
  district_id?: number;
  upazila_id?: number;
  union_id?: number;
  reported?: number;
  escalated_level?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export const requestsApi = createApi({
  reducerPath: 'requestsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['AdminRequests', 'AdminRequest', 'DeleteRequests'],
  endpoints: (builder) => ({
    listRequests: builder.query<Paginated<AdminRequest>, RequestFilters | void>({
      query: (filters) => ({
        url: `/admin/requests${toQuery(filters ?? {})}`,
        transformResponse: transformEnvelope<Paginated<AdminRequest>>,
      }),
      providesTags: ['AdminRequests'],
    }),
    getRequest: builder.query<AdminRequest, number>({
      query: (id) => ({ url: `/admin/requests/${id}`, transformResponse: transformEnvelope<AdminRequest> }),
      providesTags: (_r, _e, id) => [{ type: 'AdminRequest', id }],
    }),
    hideRequest: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: `/admin/requests/${id}/hide`, method: 'POST', body: { reason } }),
      invalidatesTags: ['AdminRequests', 'AdminRequest'],
    }),
    restoreRequest: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/requests/${id}/restore`, method: 'POST' }),
      invalidatesTags: ['AdminRequests', 'AdminRequest'],
    }),
    requestDelete: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({
        url: `/admin/requests/${id}/delete-request`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['AdminRequests', 'AdminRequest', 'DeleteRequests'],
    }),
    purgeRequest: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/requests/${id}/purge`, method: 'POST' }),
      invalidatesTags: ['AdminRequests'],
    }),
    listDeleted: builder.query<Paginated<AdminRequest>, { page?: number; limit?: number }>({
      query: (params) => ({
        url: `/admin/requests${toQuery({ status: 'deleted', ...params })}`,
        transformResponse: transformEnvelope<Paginated<AdminRequest>>,
      }),
      providesTags: ['AdminRequests'],
    }),
  }),
});

export const {
  useListRequestsQuery,
  useGetRequestQuery,
  useHideRequestMutation,
  useRestoreRequestMutation,
  useRequestDeleteMutation,
  usePurgeRequestMutation,
  useListDeletedQuery,
} = requestsApi;
