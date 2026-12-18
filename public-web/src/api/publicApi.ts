import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQuery, toQuery, transformListEnvelope } from './baseApi';

export interface PublicStats {
  donors: number;
  fulfilled_requests: number;
  districts_covered: number;
  active_donors?: number;
  urgent_requests?: number;
  new_donors_this_month?: number;
  fulfilled_requests_this_month?: number;
}

export interface HomeBanner {
  id: number;
  title_bn: string;
  title_en: string;
  subtitle_bn?: string | null;
  subtitle_en?: string | null;
  cta_label_bn?: string | null;
  cta_label_en?: string | null;
  image_url?: string | null;
  link_url?: string | null;
}

export interface FeaturedDonor {
  id: number;
  name: string;
  blood_group: string;
  is_verified: number | boolean;
  photo_url?: string | null;
  district_name_bn?: string | null;
  district_name_en?: string | null;
  upazila_name_bn?: string | null;
  upazila_name_en?: string | null;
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

export interface PublicNotice {
  id: number;
  title: string;
  body: string;
  type: 'general' | 'urgent' | 'event' | 'safety';
  scope_level: 'national' | 'district' | 'upazila' | 'union';
  district_id: number | null;
  image_url: string | null;
  is_pinned: number;
  display_mode?: 'none' | 'banner' | 'ticker';
  starts_at: string;
  expires_at: string | null;
  created_at: string;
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

export interface AppConfig {
  min_version: string;
  maintenance: boolean;
  message: string;
  otp_enabled: boolean;
  donation_gap_days?: number;
  female_gap_days?: number | null;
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
      query: () => ({ url: '/public/stats' })
    }),
    banners: builder.query<{ items: HomeBanner[] }, void>({
      query: () => ({ url: '/public/banners' }),
      transformResponse: transformListEnvelope
    }),
    featuredDonors: builder.query<{ items: FeaturedDonor[] }, void>({
      query: () => ({ url: '/public/featured-donors' }),
      transformResponse: transformListEnvelope
    }),
    appConfig: builder.query<AppConfig, void>({
      query: () => ({ url: '/public/app-config' })
    }),
    requests: builder.query<
      { items: PublicRequest[]; total: number },
      { blood_group?: string; district_id?: number; is_urgent?: boolean; page?: number; limit?: number }
    >({
      query: (params) => ({
        url: `/public/requests${toQuery(params)}`,
      })
    }),
    request: builder.query<PublicRequest, number>({
      query: (id) => ({ url: `/public/requests/${id}` })
    }),
    hospitals: builder.query<
      { items: PublicHospital[]; total: number },
      { district_id?: number; type?: string; q?: string; page?: number; limit?: number }
    >({
      query: (params) => ({
        url: `/public/hospitals${toQuery(params)}`,
      })
    }),
    notices: builder.query<
      { items: PublicNotice[] },
      { district_id?: number; display?: 'none' | 'banner' | 'ticker'; limit?: number }
    >({
      query: (params) => ({
        url: `/public/notices${toQuery(params)}`,
      })
    }),
    events: builder.query<{ items: PublicEvent[] }, { district_id?: number; days?: number }>({
      query: (params) => ({
        url: `/public/events${toQuery(params)}`,
      })
    }),
    districts: builder.query<{ items: LocationRow[] }, void>({
      query: () => ({ url: '/locations/districts' })
    }),
    upazilas: builder.query<{ items: LocationRow[] }, number>({
      query: (districtId) => ({
        url: `/locations/districts/${districtId}/upazilas`,
      })
    }),
    unions: builder.query<{ items: LocationRow[] }, number>({
      query: (upazilaId) => ({
        url: `/locations/upazilas/${upazilaId}/unions`,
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
        nonce?: number;
      }
    >({
      query: (params) => ({
        url: `/donors${toQuery(params)}`,
      })
    })
  })
});

export const {
  useStatsQuery,
  useBannersQuery,
  useFeaturedDonorsQuery,
  useAppConfigQuery,
  useRequestsQuery,
  useRequestQuery,
  useHospitalsQuery,
  useNoticesQuery,
  useEventsQuery,
  useDistrictsQuery,
  useUpazilasQuery,
  useUnionsQuery,
  useDonorsQuery
} = publicApi;
