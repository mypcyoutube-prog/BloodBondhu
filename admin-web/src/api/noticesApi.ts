import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, toQuery, type Paginated } from './baseApi';

export interface NoticeRow {
  id: number;
  title: string;
  body: string;
  type: 'general' | 'urgent' | 'event' | 'safety';
  scope_level: 'national' | 'district' | 'upazila' | 'union';
  district_id: number | null;
  upazila_id: number | null;
  union_id: number | null;
  image_url: string | null;
  is_pinned: number;
  display_mode: 'none' | 'banner' | 'ticker';
  status: 'draft' | 'pending_approval' | 'published' | 'rejected' | 'expired' | 'hidden';
  starts_at: string;
  expires_at: string | null;
  created_by: number;
  approved_by: number | null;
  approved_at: string | null;
  reject_reason: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateNoticeInput {
  title: string;
  body: string;
  type: NoticeRow['type'];
  scope_level: NoticeRow['scope_level'];
  district_id?: number | null;
  upazila_id?: number | null;
  union_id?: number | null;
  image_url?: string | null;
  is_pinned?: boolean;
  display_mode?: 'none' | 'banner' | 'ticker';
  send_push?: boolean;
  status: 'draft' | 'published';
  starts_at?: string;
  expires_at?: string | null;
}

export type UpdateNoticeInput = Partial<Omit<CreateNoticeInput, 'status' | 'send_push'>>;

export const noticesApi = createApi({
  reducerPath: 'noticesApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['AdminNotices'],
  endpoints: (builder) => ({
    adminList: builder.query<
      Paginated<NoticeRow>,
      {
        status?: string;
        type?: string;
        scope?: string;
        q?: string;
        from?: string;
        to?: string;
        page?: number;
        limit?: number;
      }
    >({
      query: (params) => ({
        url: `/admin/notices${toQuery(params)}`,
      }),
      providesTags: ['AdminNotices'],
    }),
    create: builder.mutation<NoticeRow, CreateNoticeInput>({
      query: (body) => ({ url: '/admin/notices', method: 'POST', body }),
      invalidatesTags: ['AdminNotices'],
    }),
    update: builder.mutation<NoticeRow, { id: number; patch: UpdateNoticeInput }>({
      query: ({ id, patch }) => ({ url: `/admin/notices/${id}`, method: 'PUT', body: patch }),
      invalidatesTags: ['AdminNotices'],
    }),
    pin: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/notices/${id}/pin`, method: 'POST' }),
      invalidatesTags: ['AdminNotices'],
    }),
    unpin: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/notices/${id}/unpin`, method: 'POST' }),
      invalidatesTags: ['AdminNotices'],
    }),
    hide: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/notices/${id}/hide`, method: 'POST' }),
      invalidatesTags: ['AdminNotices'],
    }),
    restore: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/notices/${id}/restore`, method: 'POST' }),
      invalidatesTags: ['AdminNotices'],
    }),
    approve: builder.mutation<void, number>({
      query: (id) => ({ url: `/admin/notices/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['AdminNotices'],
    }),
    reject: builder.mutation<void, { id: number; reason: string }>({
      query: ({ id, reason }) => ({
        url: `/admin/notices/${id}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['AdminNotices'],
    }),
    remove: builder.mutation<void, { id: number; reason?: string }>({
      query: ({ id, reason }) => ({
        url: `/admin/notices/${id}`,
        method: 'DELETE',
        body: reason ? { reason } : undefined,
      }),
      invalidatesTags: ['AdminNotices'],
    }),
    uploadImage: builder.mutation<{ image_url: string }, File>({
      query: (file) => {
        const body = new FormData();
        body.append('image', file);
        return { url: '/admin/notices/image', method: 'POST', body };
      },
    }),
  }),
});

export const {
  useAdminListQuery,
  useCreateMutation,
  useUpdateMutation,
  usePinMutation,
  useUnpinMutation,
  useHideMutation,
  useRestoreMutation,
  useApproveMutation,
  useRejectMutation,
  useRemoveMutation,
  useUploadImageMutation,
} = noticesApi;
