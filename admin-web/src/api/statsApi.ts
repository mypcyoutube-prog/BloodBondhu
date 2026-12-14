import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, transformEnvelope } from './baseApi';
import { toQuery } from './baseApi';

export interface OverviewStats {
  donors: number;
  verified_donors: number;
  open_requests: number;
  fulfilled_this_month: number;
  pending_assignment_approvals: number;
  pending_delete_requests: number;
  open_reports: number;
}

export interface TimeseriesItem {
  day: string;
  count: number;
}

export interface BloodGroupStat {
  blood_group: string;
  count: number;
}

export interface AreaStat {
  id: number;
  name_bn: string;
  name_en: string;
  donors: number;
  requests: number;
  fulfilled: number;
  fulfilled_rate?: number;
  avg_response_minutes?: number | null;
}

export interface ModeratorStat {
  user_id: number;
  name: string;
  role: string;
  actions: number;
  last_action_at: string | null;
}

export const statsApi = createApi({
  reducerPath: 'statsApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Overview', 'Timeseries', 'BloodGroups', 'ByArea', 'Moderators'],
  endpoints: (builder) => ({
    overview: builder.query<OverviewStats, void>({
      query: () => ({ url: '/admin/stats/overview', transformResponse: transformEnvelope<OverviewStats> }),
      providesTags: ['Overview'],
    }),
    timeseries: builder.query<{ items: TimeseriesItem[] }, { metric: string; days: number }>({
      query: ({ metric, days }) => ({
        url: `/admin/stats/timeseries${toQuery({ metric, days })}`,
        transformResponse: transformEnvelope<{ items: TimeseriesItem[] }>,
      }),
      providesTags: ['Timeseries'],
    }),
    bloodGroups: builder.query<{ items: BloodGroupStat[] }, { district_id?: number; upazila_id?: number }>({
      query: (params) => ({
        url: `/admin/stats/blood-groups${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: BloodGroupStat[] }>,
      }),
      providesTags: ['BloodGroups'],
    }),
    byArea: builder.query<{ items: AreaStat[] }, { level: string; parent_id?: number }>({
      query: (params) => ({
        url: `/admin/stats/by-area${toQuery(params)}`,
        transformResponse: transformEnvelope<{ items: AreaStat[] }>,
      }),
      providesTags: ['ByArea'],
    }),
    moderators: builder.query<{ items: ModeratorStat[] }, void>({
      query: () => ({ url: '/admin/stats/moderators', transformResponse: transformEnvelope<{ items: ModeratorStat[] }> }),
      providesTags: ['Moderators'],
    }),
  }),
});

export const {
  useOverviewQuery,
  useTimeseriesQuery,
  useBloodGroupsQuery,
  useByAreaQuery,
  useModeratorsQuery,
} = statsApi;
