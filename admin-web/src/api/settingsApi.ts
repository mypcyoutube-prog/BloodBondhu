import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope } from './baseApi';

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
      query: () => ({ url: '/admin/settings', transformResponse: transformEnvelope<{ items: SettingRow[] }> }),
      providesTags: ['Settings'],
    }),
    update: builder.mutation<void, { settings: Record<string, string | number | boolean> }>({
      query: (body) => ({ url: '/admin/settings', method: 'PUT', body }),
      invalidatesTags: ['Settings'],
    }),
  }),
});

export const { useGetQuery, useUpdateMutation } = settingsApi;
