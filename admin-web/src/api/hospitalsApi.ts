import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope, toQuery, type Paginated } from './baseApi';

export interface HospitalRow {
  id: number;
  name: string;
  name_bn: string | null;
  type: string;
  phone: string | null;
  map_link: string | null;
  district_id: number;
  district_bn: string | null;
  district_en: string | null;
  upazila_id: number | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  is_active: number;
  created_at: string;
}

export interface HospitalInput {
  name: string;
  name_bn?: string;
  type: string;
  phone?: string;
  map_link?: string;
  district_id: number;
  upazila_id?: number;
}

export const hospitalsApi = createApi({
  reducerPath: 'hospitalsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Hospitals'],
  endpoints: (builder) => ({
    list: builder.query<
      Paginated<HospitalRow>,
      { district_id?: number; upazila_id?: number; type?: string; q?: string; page?: number; limit?: number }
    >({
      query: (params) => ({
        url: `/hospitals${toQuery(params)}`,
        transformResponse: transformEnvelope<Paginated<HospitalRow>>,
      }),
      providesTags: ['Hospitals'],
    }),
    create: builder.mutation<HospitalRow, HospitalInput>({
      query: (body) => ({ url: '/admin/hospitals', method: 'POST', body }),
      invalidatesTags: ['Hospitals'],
    }),
    update: builder.mutation<HospitalRow, { id: number; patch: Partial<HospitalInput> }>({
      query: ({ id, patch }) => ({ url: `/admin/hospitals/${id}`, method: 'PATCH', body: patch }),
      invalidatesTags: ['Hospitals'],
    }),
    deactivate: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/hospitals/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Hospitals'],
    }),
  }),
});

export const { useListQuery, useCreateMutation, useUpdateMutation, useDeactivateMutation } = hospitalsApi;
