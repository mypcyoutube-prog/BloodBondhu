import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQuery, transformEnvelope, toQuery } from './baseApi';

export interface VerifyResult {
  isNewUser: boolean;
  user?: { id: number; name: string; blood_group: string };
  accessToken?: string;
  refreshToken?: string;
  registrationToken?: string;
}

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery,
  tagTypes: ['Me', 'MyRequests', 'MyDonations', 'MyNotifications'],
  endpoints: (builder) => ({
    verifyToken: builder.mutation<VerifyResult, { idToken: string; deviceInfo?: string }>({
      query: (body) => ({
        url: '/auth/verify-token',
        method: 'POST',
        body,
        transformResponse: transformEnvelope<VerifyResult>
      })
    }),
    register: builder.mutation<
      VerifyResult,
      {
        registrationToken: string;
        name: string;
        blood_group: string;
        gender: string;
        birth_date: string;
        district_id: number;
        upazila_id: number;
        union_id?: number;
        last_donation_date?: string | null;
        is_available: boolean;
        consents: { privacy: boolean; donor_listing: boolean; notifications: boolean; age18: boolean };
      }
    >({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        body,
        transformResponse: transformEnvelope<VerifyResult>
      })
    }),
    me: builder.query<
      {
        user: { id: number; name: string; blood_group: string; district_bn?: string | null; upazila_bn?: string | null; union_bn?: string | null; last_donation_date?: string | null; is_available?: number };
        roles: { id: number; role: string; scope_type: string; scope_id: number | null; status: string }[];
      },
      void
    >({
      query: () => ({
        url: '/auth/me',
        transformResponse: transformEnvelope<{
          user: { id: number; name: string; blood_group: string; district_bn?: string | null; upazila_bn?: string | null; union_bn?: string | null; last_donation_date?: string | null; is_available?: number };
          roles: { id: number; role: string; scope_type: string; scope_id: number | null; status: string }[];
        }>
      }),
      providesTags: ['Me']
    }),
    myRequests: builder.query<{ items: { id: number; blood_group: string; status: string; bags: number; created_at: string }[] }, { page?: number; limit?: number }>({
      query: (params) => ({
        url: `/requests/mine${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: { id: number; blood_group: string; status: string; bags: number; created_at: string }[] }>
      }),
      providesTags: ['MyRequests']
    }),
    myDonations: builder.query<{ items: { id: number; donated_at: string; blood_group?: string }[] }, { page?: number; limit?: number }>({
      query: (params) => ({
        url: `/users/me/donations${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: { id: number; donated_at: string } }>
      }),
      providesTags: ['MyDonations']
    }),
    myNotifications: builder.query<{ items: { id: number; title: string; body: string; is_read: number; created_at: string; ref_type?: string | null; ref_id?: number | null }[] }, { page?: number; limit?: number }>({
      query: (params) => ({
        url: `/notifications${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: { id: number; title: string; body: string; is_read: number; created_at: string } }>
      }),
      providesTags: ['MyNotifications']
    }),
    requestContact: builder.mutation<{ phone: string }, number>({
      query: (id) => ({
        url: `/requests/${id}/contact`,
        method: 'POST',
        transformResponse: transformEnvelope<{ phone: string }>
      })
    }),
    donorContact: builder.mutation<{ phone: string }, number>({
      query: (id) => ({
        url: `/donors/${id}/contact-request`,
        method: 'POST',
        transformResponse: transformEnvelope<{ phone: string }>
      })
    }),
    logout: builder.mutation<void, { refreshToken: string }>({
      query: (body) => ({ url: '/auth/logout', method: 'POST', body })
    })
  })
});

export const {
  useVerifyTokenMutation,
  useRegisterMutation,
  useMeQuery,
  useMyRequestsQuery,
  useMyDonationsQuery,
  useMyNotificationsQuery,
  useRequestContactMutation,
  useDonorContactMutation,
  useLogoutMutation
} = authApi;
