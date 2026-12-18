import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQuery, toQuery } from './baseApi';

export interface VerifyResult {
  isNewUser: boolean;
  user?: { id: number; name: string; blood_group: string };
  accessToken?: string;
  refreshToken?: string;
  registrationToken?: string;
}

export interface OtpRequestResult {
  sent: boolean;
  expires_in: number;
}

export interface OtpVerifyResult {
  isNewUser: boolean;
  user?: { id: number; name: string; blood_group: string };
  accessToken?: string;
  refreshToken?: string;
  registrationToken?: string;
}

export interface LoginResult {
  user?: { id: number; name: string; blood_group: string };
  accessToken?: string;
  refreshToken?: string;
  otp_required?: boolean;
  login_token?: string;
}

export interface ProfilePatch {
  name?: string;
  gender?: 'male' | 'female' | 'other';
  birth_date?: string;
  blood_group?: string;
  district_id?: number;
  upazila_id?: number;
  union_id?: number | null;
  weight_kg?: number | null;
  address_line?: string | null;
  village_ward?: string | null;
  health_notes?: string | null;
  last_donation_date?: string | null;
  donation_volume_ml?: number | null;
  exercises_regularly?: boolean | number | null;
  language?: 'bn' | 'en';
  theme?: 'system' | 'light' | 'dark';
  push_enabled?: boolean;
  push_prefs?: Record<string, boolean> | null;
}

export interface DonorPublicCard {
  id: number;
  name: string;
  blood_group: string;
  is_verified: boolean;
  photo_url: string | null;
  gender?: string | null;
  is_available?: boolean;
  last_donation_date?: string | null;
  area: {
    union_bn: string | null;
    union_en: string | null;
    upazila_bn: string | null;
    upazila_en: string | null;
    district_bn: string | null;
    district_en: string | null;
  };
  badges: number;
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
      })
    }),
    otpRequest: builder.mutation<OtpRequestResult, { phone: string }>({
      query: (body) => ({
        url: '/auth/otp-request',
        method: 'POST',
        body,
      })
    }),
    otpVerify: builder.mutation<OtpVerifyResult, { phone: string; code: string; deviceInfo?: string }>({
      query: (body) => ({
        url: '/auth/otp-verify',
        method: 'POST',
        body,
      })
    }),
    login: builder.mutation<LoginResult, { identifier: string; password: string }>({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
        body,
      })
    }),
    verifyTwoFactor: builder.mutation<LoginResult, { login_token: string; code: string; deviceInfo?: string }>({
      query: (body) => ({
        url: '/auth/login/verify-2fa',
        method: 'POST',
        body,
      })
    }),
    forgotPassword: builder.mutation<{ sent: true; expires_in: number }, { identifier: string }>({
      query: (body) => ({
        url: '/auth/forgot-password',
        method: 'POST',
        body,
      })
    }),
    resetPassword: builder.mutation<{ reset: true }, { identifier: string; code: string; new_password: string }>({
      query: (body) => ({
        url: '/auth/reset-password',
        method: 'POST',
        body,
      })
    }),
    register: builder.mutation<
      VerifyResult,
      {
        registrationToken?: string;
        phone?: string;
        email?: string;
        password?: string;
        name: string;
        blood_group: string;
        gender: string;
        birth_date: string;
        district_id: number;
        upazila_id: number;
        union_id?: number;
        village_ward?: string;
        last_donation_date?: string | null;
        last_donation_volume_ml?: number | null;
        health_notes?: string;
        exercises_regularly?: boolean | null;
        weight_kg?: number;
        address_line?: string;
        is_available: boolean;
        consents: {
          privacy: boolean;
          donor_listing: boolean;
          notifications: boolean;
          age18: boolean;
          policy_version?: string;
        };
      }
    >({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        body,
      })
    }),
    me: builder.query<
      {
        id: number;
        name: string;
        phone: string;
        blood_group: string;
        gender: string;
        birth_date: string;
        district_id?: number;
        upazila_id?: number;
        union_id?: number | null;
        photo_url?: string | null;
        address_line?: string | null;
        weight_kg?: number | null;
        language?: 'bn' | 'en';
        status?: string;
        district_bn?: string | null;
        district_en?: string | null;
        upazila_bn?: string | null;
        upazila_en?: string | null;
        union_bn?: string | null;
        union_en?: string | null;
        last_donation_date?: string | null;
        village_ward?: string | null;
        health_notes?: string | null;
        exercises_regularly?: boolean | number | null;
        donation_volume_ml?: number | null;
        theme?: 'system' | 'light' | 'dark';
        push_enabled?: boolean | number;
        push_prefs?: Record<string, boolean> | string | null;
        is_available?: boolean | number;
        is_verified?: boolean | number;
        roles: { id: number; role: string; scope_type: string; scope_id: number | null; status: string }[];
      },
      void
    >({
      query: () => ({
        url: '/auth/me',
      }),
      providesTags: ['Me']
    }),
    updateProfile: builder.mutation<Record<string, unknown>, ProfilePatch>({
      query: (body) => ({
        url: '/users/me',
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Me']
    }),
    updateAvailability: builder.mutation<Record<string, unknown>, boolean>({
      query: (is_available) => ({
        url: '/users/me/availability',
        method: 'PATCH',
        body: { is_available },
      }),
      invalidatesTags: ['Me']
    }),
    myRequests: builder.query<{ items: { id: number; blood_group: string; status: string; bags: number; created_at: string }[] }, { page?: number; limit?: number }>({
      query: (params) => ({
        url: `/requests/mine${toQuery(params)}`,
      }),
      providesTags: ['MyRequests']
    }),
    myDonations: builder.query<{ items: { id: number; donated_at: string; blood_group?: string }[] }, { page?: number; limit?: number }>({
      query: (params) => ({
        url: `/users/me/donations${toQuery(params)}`,
      }),
      providesTags: ['MyDonations']
    }),
    myNotifications: builder.query<
      {
        items: {
          id: number;
          title: string;
          body: string;
          type?: string | null;
          is_read: number;
          created_at: string;
          ref_type?: string | null;
          ref_id?: number | null;
        }[];
        unread: number;
      },
      { page?: number; limit?: number; unread?: boolean; type?: string }
    >({
      query: (params) => ({
        url: `/notifications${toQuery(params)}`,
      }),
      transformResponse: (res: { items: unknown[]; total?: number }) => ({
        items: (res.items ?? []) as {
          id: number;
          title: string;
          body: string;
          type?: string | null;
          is_read: number;
          created_at: string;
          ref_type?: string | null;
          ref_id?: number | null;
        }[],
        unread: Number(res.total ?? 0)
      }),
      providesTags: ['MyNotifications']
    }),
    unreadNotificationsCount: builder.query<number, void>({
      query: () => ({ url: '/notifications?unread=true&limit=1' }),
      transformResponse: (res: { total?: number }) => Number(res.total ?? 0),
      providesTags: ['MyNotifications']
    }),
    markAllNotificationsRead: builder.mutation<void, void>({
      query: () => ({ url: '/notifications/read-all', method: 'POST' }),
      invalidatesTags: ['MyNotifications']
    }),
    requestContact: builder.mutation<{ phone: string }, number>({
      query: (id) => ({
        url: `/requests/${id}/contact`,
        method: 'POST',
      })
    }),
    donorPublic: builder.query<DonorPublicCard, number>({
      query: (id) => ({ url: `/users/${id}/public` })
    }),
    donorContact: builder.mutation<{ phone: string }, number>({
      query: (id) => ({
        url: `/donors/${id}/contact-request`,
        method: 'POST',
      })
    }),
    deactivateAccount: builder.mutation<void, void>({
      query: () => ({ url: '/users/me/deactivate', method: 'POST' }),
      invalidatesTags: ['Me']
    }),
    logout: builder.mutation<void, { refreshToken: string }>({
      query: (body) => ({ url: '/auth/logout', method: 'POST', body })
    })
  })
});

export const {
  useVerifyTokenMutation,
  useOtpRequestMutation,
  useOtpVerifyMutation,
  useVerifyTwoFactorMutation,
  useLoginMutation,
  useRegisterMutation,
  useMeQuery,
  useUpdateProfileMutation,
  useUpdateAvailabilityMutation,
  useMyRequestsQuery,
  useMyDonationsQuery,
  useMyNotificationsQuery,
  useUnreadNotificationsCountQuery,
  useMarkAllNotificationsReadMutation,
  useRequestContactMutation,
  useDonorPublicQuery,
  useDonorContactMutation,
  useDeactivateAccountMutation,
  useLogoutMutation
} = authApi;
