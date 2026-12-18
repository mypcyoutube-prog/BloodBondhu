import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, toQuery, type Paginated } from './baseApi';

export interface AdminUserRow {
  id: number;
  name: string;
  blood_group: string;
  status: string;
  is_verified: number;
  is_available: number;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  union_bn: string | null;
  union_en: string | null;
  created_at: string;
}

export interface AdminUserDetail extends AdminUserRow {
  phone: string | null;
  email: string | null;
  donation_count: number;
  open_reports: number;
  active_roles: { id: number; role: string; scope_type: string; scope_id: number | null }[];
}

export interface UserFilters {
  q?: string;
  blood_group?: string;
  status?: string;
  is_verified?: number;
  district_id?: number;
  upazila_id?: number;
  union_id?: number;
  page?: number;
  limit?: number;
}

export const usersApi = createApi({
  reducerPath: 'usersApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['AdminUsers', 'AdminUser'],
  endpoints: (builder) => ({
    listUsers: builder.query<Paginated<AdminUserRow>, UserFilters | void>({
      query: (filters) => ({
        url: `/admin/users${toQuery(filters ?? {})}`,
      }),
      providesTags: ['AdminUsers'],
    }),
    getUser: builder.query<AdminUserDetail, number>({
      query: (id) => ({ url: `/admin/users/${id}` }),
      providesTags: (_r, _e, id) => [{ type: 'AdminUser', id }],
    }),
    verifyUser: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/users/${id}/verify`, method: 'POST' }),
      invalidatesTags: ['AdminUsers', 'AdminUser'],
    }),
    suspendUser: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({ url: `/admin/users/${id}/suspend`, method: 'POST', body: { reason } }),
      invalidatesTags: ['AdminUsers', 'AdminUser'],
    }),
    unsuspendUser: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/users/${id}/unsuspend`, method: 'POST' }),
      invalidatesTags: ['AdminUsers', 'AdminUser'],
    }),
    requestUserDelete: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({
        url: `/admin/users/${id}/delete-request`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['AdminUsers', 'AdminUser'],
    }),
    temporaryPassword: builder.mutation<{ id: number; name: string; temporary_password: string }, number>({
      query: (id) => ({ url: `/admin/users/${id}/temporary-password`, method: 'POST' }),
      invalidatesTags: ['AdminUsers', 'AdminUser'],
    }),
    setAvailability: builder.mutation<{ id: number; is_available: boolean }, { id: number; is_available: boolean }>({
      query: ({ id, is_available }) => ({
        url: `/admin/users/${id}/availability`,
        method: 'POST',
        body: { is_available },
      }),
      invalidatesTags: ['AdminUsers', 'AdminUser'],
    }),
  }),
});

export const {
  useListUsersQuery,
  useGetUserQuery,
  useVerifyUserMutation,
  useSuspendUserMutation,
  useUnsuspendUserMutation,
  useRequestUserDeleteMutation,
  useTemporaryPasswordMutation,
  useSetAvailabilityMutation,
} = usersApi;
