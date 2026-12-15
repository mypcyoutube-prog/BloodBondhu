import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth } from './baseApi';

export interface SettingRow {
  key: string;
  value: string;
  overridden: boolean;
  updated_by: number | null;
  updated_at: string | null;
}

export const settingsApi = createApi({
  reducerPath: 'settingsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Settings'],
  endpoints: (builder) => ({
    get: builder.query<{ items: SettingRow[] }, void>({
      query: () => ({ url: '/admin/settings' }),
      providesTags: ['Settings'],
    }),
    update: builder.mutation<void, { settings: Record<string, string | number | boolean> }>({
      query: (body) => ({ url: '/admin/settings', method: 'PUT', body }),
      invalidatesTags: ['Settings'],
    }),
    testSms: builder.mutation<{ sent: boolean }, { phone: string }>({
      query: (body) => ({ url: '/admin/settings/test-sms', method: 'POST', body }),
    }),
    testEmail: builder.mutation<{ sent: boolean }, { email: string }>({
      query: (body) => ({ url: '/admin/settings/test-email', method: 'POST', body }),
    }),
  }),
});

export const { useGetQuery, useUpdateMutation, useTestSmsMutation, useTestEmailMutation } = settingsApi;
