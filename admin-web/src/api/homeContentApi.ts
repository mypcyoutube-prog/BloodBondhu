import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth } from './baseApi';

export interface BannerRow {
  id: number;
  title_bn: string;
  title_en: string;
  subtitle_bn: string | null;
  subtitle_en: string | null;
  cta_label_bn: string | null;
  cta_label_en: string | null;
  image_url: string | null;
  link_url: string | null;
  sort_order: number;
  is_active: number;
}

export interface BannerInput {
  title_bn: string;
  title_en: string;
  subtitle_bn?: string | null;
  subtitle_en?: string | null;
  cta_label_bn?: string | null;
  cta_label_en?: string | null;
  image_url?: string | null;
  link_url?: string | null;
  sort_order?: number;
  is_active?: boolean;
}

export interface FeaturedDonorRow {
  id: number;
  name: string;
  photo_url: string | null;
  blood_group: string;
  is_verified: number;
  district_name_bn: string | null;
  district_name_en: string | null;
  upazila_name_bn: string | null;
  upazila_name_en: string | null;
  sort_order: number;
}

export const homeContentApi = createApi({
  reducerPath: 'homeContentApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['AdminBanners', 'AdminFeaturedDonors'],
  endpoints: (builder) => ({
    listBanners: builder.query<{ items: BannerRow[] }, { include_inactive?: boolean }>({
      query: (params) => ({
        url: `/admin/banners${params.include_inactive ? '?include_inactive=true' : ''}`,
      }),
      providesTags: ['AdminBanners'],
    }),
    createBanner: builder.mutation<BannerRow, BannerInput>({
      query: (body) => ({ url: '/admin/banners', method: 'POST', body }),
      invalidatesTags: ['AdminBanners'],
    }),
    updateBanner: builder.mutation<BannerRow, { id: number; patch: Partial<BannerInput> }>({
      query: ({ id, patch }) => ({ url: `/admin/banners/${id}`, method: 'PATCH', body: patch }),
      invalidatesTags: ['AdminBanners'],
    }),
    deleteBanner: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/banners/${id}`, method: 'DELETE' }),
      invalidatesTags: ['AdminBanners'],
    }),
    uploadBannerImage: builder.mutation<{ image_url: string }, File>({
      query: (file) => {
        const body = new FormData();
        body.append('image', file);
        return { url: '/admin/banners/image', method: 'POST', body };
      },
    }),
    listFeatured: builder.query<{ items: FeaturedDonorRow[] }, void>({
      query: () => ({ url: '/admin/featured-donors' }),
      providesTags: ['AdminFeaturedDonors'],
    }),
    pinFeatured: builder.mutation<void, { user_id: number; sort_order?: number }>({
      query: (body) => ({ url: '/admin/featured-donors', method: 'POST', body }),
      invalidatesTags: ['AdminFeaturedDonors'],
    }),
    unpinFeatured: builder.mutation<void, number>({
      query: (userId) => ({ url: `/admin/featured-donors/${userId}`, method: 'DELETE' }),
      invalidatesTags: ['AdminFeaturedDonors'],
    }),
  }),
});

export const {
  useListBannersQuery,
  useCreateBannerMutation,
  useUpdateBannerMutation,
  useDeleteBannerMutation,
  useUploadBannerImageMutation,
  useListFeaturedQuery,
  usePinFeaturedMutation,
  useUnpinFeaturedMutation,
} = homeContentApi;
