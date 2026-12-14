import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth } from './baseApi';
import type { AdminRoleRow, AdminUser } from '@/lib/auth-store';

export interface VerifyTokenResult {
  isNewUser: boolean;
  user?: AdminUser;
  roles?: { id?: number; role: string; scope_type: string; scope_id: number | null; status: string }[];
  accessToken?: string;
  refreshToken?: string;
  registrationToken?: string;
}

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['MyRoles'],
  endpoints: (builder) => ({
    verifyToken: builder.mutation<VerifyTokenResult, { idToken: string; deviceInfo?: string }>({
      query: (body) => ({
        url: '/auth/verify-token',
        method: 'POST',
        body,
      }),
    }),
    devLogin: builder.mutation<VerifyTokenResult, { phone: string }>({
      query: (body) => ({
        url: '/auth/dev-login',
        method: 'POST',
        body,
      }),
    }),
    adminLogin: builder.mutation<VerifyTokenResult, { phone: string; password: string }>({
      query: (body) => ({
        url: '/auth/admin-login',
        method: 'POST',
        body,
      }),
    }),
    refresh: builder.mutation<{ accessToken: string; refreshToken?: string }, { refreshToken: string }>(
      {
        query: (body) => ({
          url: '/auth/refresh',
          method: 'POST',
          body,
        }),
      }
    ),
    rolesMy: builder.query<AdminRoleRow[], void>({
      query: () => ({ url: '/roles/my' }),
      providesTags: ['MyRoles'],
    }),
  }),
});

export const { useVerifyTokenMutation, useAdminLoginMutation, useDevLoginMutation, useRefreshMutation, useRolesMyQuery } = authApi;
