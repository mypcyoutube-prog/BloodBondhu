import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope } from './baseApi';

export interface District {
  id: number;
  name_bn: string;
  name_en: string;
  division: string | null;
}

export interface Upazila {
  id: number;
  district_id: number;
  name_bn: string;
  name_en: string;
  is_district_sadar: number;
}

export interface Union {
  id: number;
  upazila_id: number;
  name_bn: string;
  name_en: string;
  is_pourashava: number;
}

export const locationsApi = createApi({
  reducerPath: 'locationsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Districts', 'Upazilas', 'Unions'],
  endpoints: (builder) => ({
    districts: builder.query<{ items: District[] }, void>({
      query: () => ({ url: '/locations/districts', transformResponse: transformEnvelope<{ items: District[] }> }),
      providesTags: ['Districts'],
    }),
    upazilas: builder.query<{ items: Upazila[] }, number>({
      query: (districtId) => ({
        url: `/locations/districts/${districtId}/upazilas`,
        transformResponse: transformEnvelope<{ items: Upazila[] }>,
      }),
      providesTags: (_r, _e, id) => [{ type: 'Upazilas', id }],
    }),
    unions: builder.query<{ items: Union[] }, number>({
      query: (upazilaId) => ({
        url: `/locations/upazilas/${upazilaId}/unions`,
        transformResponse: transformEnvelope<{ items: Union[] }>,
      }),
      providesTags: (_r, _e, id) => [{ type: 'Unions', id }],
    }),
  }),
});

export const { useDistrictsQuery, useUpazilasQuery, useUnionsQuery } = locationsApi;
