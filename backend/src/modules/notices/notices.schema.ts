import { z } from 'zod';

export const NOTICE_TYPES = ['general', 'urgent', 'event', 'safety'] as const;
export const NOTICE_SCOPE_LEVELS = ['national', 'district', 'upazila', 'union'] as const;
export const NOTICE_STATUSES = [
  'draft',
  'pending_approval',
  'published',
  'rejected',
  'expired',
  'hidden'
] as const;

/* Plain text only: strip HTML tags and control characters so no markup
   survives into the app, website or admin panel. */
export function sanitizeNoticeText(input: string): string {
  return input
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const sanitizedString = (max: number) =>
  z
    .string()
    .transform(sanitizeNoticeText)
    .refine((s) => s.length > 0 && s.length <= max, {
      message: `must be between 1 and ${max} characters after sanitization`
    });

const optionalSanitized = (max: number) =>
  z
    .string()
    .optional()
    .transform((s) => (s === undefined ? undefined : sanitizeNoticeText(s)))
    .refine((s) => s === undefined || s.length <= max, {
      message: `must be at most ${max} characters after sanitization`
    });

export const listQuerySchema = z.object({
  type: z.enum(NOTICE_TYPES).optional(),
  display: z.enum(['none', 'banner', 'ticker']).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().trim().max(200).optional()
});

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

export const NOTICE_DISPLAY_MODES = ['none', 'banner', 'ticker'] as const;

export const publicListQuerySchema = z.object({
  district_id: z.coerce.number().int().positive().optional(),
  display: z.enum(['none', 'banner', 'ticker']).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(10)
});

export const createSchema = z
  .object({
    title: sanitizedString(120),
    body: sanitizedString(2000),
    type: z.enum(NOTICE_TYPES).default('general'),
    scope_level: z.enum(NOTICE_SCOPE_LEVELS),
    district_id: z.coerce.number().int().positive().nullable().optional(),
    upazila_id: z.coerce.number().int().positive().nullable().optional(),
    union_id: z.coerce.number().int().positive().nullable().optional(),
    image_url: z.string().trim().max(500).optional(),
    is_pinned: z.coerce.boolean().default(false),
    display_mode: z.enum(NOTICE_DISPLAY_MODES).default('none'),
    send_push: z.coerce.boolean().default(true),
    status: z.enum(['draft', 'published']).default('published'),
    starts_at: z.coerce.date().optional(),
    expires_at: z.coerce.date().nullable().optional()
  })
  .strict();

export const updateSchema = z
  .object({
    title: sanitizedString(120).optional(),
    body: sanitizedString(2000).optional(),
    type: z.enum(NOTICE_TYPES).optional(),
    scope_level: z.enum(NOTICE_SCOPE_LEVELS).optional(),
    district_id: z.coerce.number().int().positive().nullable().optional(),
    upazila_id: z.coerce.number().int().positive().nullable().optional(),
    union_id: z.coerce.number().int().positive().nullable().optional(),
    image_url: z.string().trim().max(500).nullable().optional(),
    is_pinned: z.coerce.boolean().optional(),
    display_mode: z.enum(NOTICE_DISPLAY_MODES).optional(),
    starts_at: z.coerce.date().optional(),
    expires_at: z.coerce.date().nullable().optional()
  })
  .strict();

export const decisionSchema = z
  .object({ reason: sanitizedString(500) })
  .strict();

export const deleteSchema = z
  .object({ reason: optionalSanitized(300) })
  .strict();

export const adminListQuerySchema = z.object({
  status: z.enum(NOTICE_STATUSES).optional(),
  type: z.enum(NOTICE_TYPES).optional(),
  scope: z.enum(NOTICE_SCOPE_LEVELS).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});
