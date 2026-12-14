import { z } from 'zod';
import { BLOOD_GROUPS } from '../requests/requests.constants';

export const createBroadcastSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    body: z.string().trim().min(3).max(1000),
    scope_type: z.enum(['country', 'district', 'upazila', 'union']),
    scope_id: z.coerce.number().int().positive().nullable().optional(),
    blood_group: z.enum(BLOOD_GROUPS).optional()
  })
  .strict();

export const rejectBroadcastSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

export const listQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'sent']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});
