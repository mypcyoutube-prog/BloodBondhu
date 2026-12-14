import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQuery, transformEnvelope, toQuery } from './baseApi';

export interface PublicStats {
  donors: number;
  fulfilled_requests: number;
  districts_covered: number;
}

export interface PublicRequest {
  id: number;
  blood_group: string;
  bags: number;
  hospital_name: string | null;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  union_bn: string | null;
  union_en: string | null;
  is_urgent: number;
  needed_by: string;
  created_at: string;
  status: string;
}

export interface PublicHospital {
  id: number;
  name: string;
  name_bn: string | null;
  type: string;
  map_link: string | null;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
}

export interface PublicEvent {
  id: number;
  title: string;
  description: string | null;
  venue: string | null;
  starts_at: string;
  interest_count: number;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
}

export interface DonorResult {
  id: number;
  name: string;
  blood_group: string;
  district_bn: string | null;
  district_en: string | null;
  upazila_bn: string | null;
  upazila_en: string | null;
  union_bn: string | null;
  union_en: string | null;
  is_verified: number;
  last_active_label?: string | null;
  badge_count?: number;
}

export interface LocationRow {
  id: number;
  name_bn: string;
  name_en: string;
  is_district_sadar?: number;
  is_pourashava?: number;
}

export const publicApi = createApi({
  reducerPath: 'publicApi',
  baseQuery,
  tagTypes: [],
  endpoints: (builder) => ({
    stats: builder.query<PublicStats, void>({
      query: () => ({ url: '/public/stats', transformResponse: transformEnvelope<PublicStats> })
    }),
    requests: builder.query<
      { items: PublicRequest[]; total: number },
      { blood_group?: string; district_id?: number; is_urgent?: boolean; page?: number; limit?: number }
    >({
      query: (params) => ({
        url: `/public/requests${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: PublicRequest[]; total: number }>
      })
    }),
    request: builder.query<PublicRequest, number>({
      query: (id) => ({ url: `/public/requests/${id}`, transformResponse: transformEnvelope<PublicRequest> })
    }),
    hospitals: builder.query<
      { items: PublicHospital[]; total: number },
      { district_id?: number; type?: string; q?: string; page?: number; limit?: number }
    >({
      query: (params) => ({
        url: `/public/hospitals${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: PublicHospital[]; total: number }>
      })
    }),
    events: builder.query<{ items: PublicEvent[] }, { district_id?: number; days?: number }>({
      query: (params) => ({
        url: `/public/events${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: PublicEvent[] }>
      })
    }),
    districts: builder.query<{ items: LocationRow[] }, void>({
      query: () => ({ url: '/locations/districts', transformResponse: transformEnvelope<{ items: LocationRow[] }> })
    }),
    upazilas: builder.query<{ items: LocationRow[] }, number>({
      query: (districtId) => ({
        url: `/locations/districts/${districtId}/upazilas`,
        transformResponse: transformEnvelope<{ items: LocationRow[] }>
      })
    }),
    unions: builder.query<{ items: LocationRow[] }, number>({
      query: (upazilaId) => ({
        url: `/locations/upazilas/${upazilaId}/unions`,
        transformResponse: transformEnvelope<{ items: LocationRow[] }>
      })
    }),
    donors: builder.query<
      { items: DonorResult[]; meta: { searched_level: string; widened: boolean; total: number } },
      {
        blood_group: string;
        district_id: number;
        upazila_id?: number;
        union_id?: number;
        sadar?: string;
        available?: number;
        eligible_only?: number;
        widen?: number;
        page?: number;
        limit?: number;
      }
    >({
      query: (params) => ({
        url: `/donors${toQuery(params)}`,
        transformResponse: transformEnvelope<{
          items: DonorResult[];
          meta: { searched_level: string; widened: boolean; total: number };
        }>
      })
    })
  })
});

export const {
  useStatsQuery,
  useRequestsQuery,
  useRequestQuery,
  useHospitalsQuery,
  useEventsQuery,
  useDistrictsQuery,
  useUpazilasQuery,
  useUnionsQuery,
  useDonorsQuery
} = publicApi;
