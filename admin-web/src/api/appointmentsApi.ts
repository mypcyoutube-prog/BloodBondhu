import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope, toQuery, type Paginated } from './baseApi';

export interface AssignmentRow {
  id: number;
  user_id: number;
  candidate_name: string | null;
  phone: string | null;
  role: string;
  scope_type: string;
  scope_id: number | null;
  status: string;
  removal_requested: number;
  proposed_by: number | null;
  proposer_name?: string | null;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  union_bn: string | null;
  union_en: string | null;
  created_at: string;
  reviewed_at: string | null;
  reject_reason?: string | null;
}

export interface CandidateRow {
  id: number;
  name: string;
  phone_masked: string;
  blood_group: string;
  district_bn: string | null;
  upazila_bn: string | null;
  union_bn: string | null;
}

export const appointmentsApi = createApi({
  reducerPath: 'appointmentsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Assignments', 'PendingAssignments'],
  endpoints: (builder) => ({
    listAssignments: builder.query<
      Paginated<AssignmentRow>,
      { status?: string; role?: string; page?: number; limit?: number }
    >({
      query: (params) => ({
        url: `/assignments${toQuery(params)}`,
        transformResponse: transformEnvelope<Paginated<AssignmentRow>>,
      }),
      providesTags: ['Assignments'],
    }),
    pendingAssignments: builder.query<{ items: AssignmentRow[] }, void>({
      query: () => ({
        url: '/assignments/pending',
        transformResponse: transformEnvelope<{ items: AssignmentRow[] }>,
      }),
      providesTags: ['PendingAssignments'],
    }),
    propose: builder.mutation<
      AssignmentRow,
      { user_id?: number; phone?: string; role: string; scope_type: string; scope_id?: number }
    >({
      query: (body) => ({ url: '/assignments', method: 'POST', body }),
      invalidatesTags: ['Assignments', 'PendingAssignments'],
    }),
    approve: builder.mutation<void, number>({
      query: (id) => ({ url: `/assignments/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['Assignments', 'PendingAssignments'],
    }),
    reject: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: `/assignments/${id}/reject`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Assignments', 'PendingAssignments'],
    }),
    remove: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: `/assignments/${id}/remove`, method: 'POST', body: { reason } }),
      invalidatesTags: ['Assignments', 'PendingAssignments'],
    }),
    searchCandidates: builder.query<{ items: CandidateRow[] }, { q: string; page?: number; limit?: number }>({
      query: (params) => ({
        url: `/users/search-candidates${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: CandidateRow[] }>,
      }),
    }),
  }),
});

export const {
  useListAssignmentsQuery,
  usePendingAssignmentsQuery,
  useProposeMutation,
  useApproveMutation,
  useRejectMutation,
  useRemoveMutation,
  useSearchCandidatesQuery,
  useLazySearchCandidatesQuery,
} = appointmentsApi;
