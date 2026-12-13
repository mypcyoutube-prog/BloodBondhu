import { z } from 'zod';

export const proposeAssignmentSchema = z
  .object({
    user_id: z.coerce.number().int().positive().optional(),
    phone: z.string().trim().optional(),
    role: z.enum(['super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod']),
    scope_type: z.enum(['country', 'district', 'upazila', 'union']),
    scope_id: z.coerce.number().int().positive().nullish()
  })
  .refine((v) => v.user_id !== undefined || v.phone !== undefined, {
    message: 'user_id or phone is required',
    path: ['user_id']
  });

export const listAssignmentsSchema = z.object({
  status: z.enum(['pending', 'active', 'rejected', 'removed']).optional(),
  role: z
    .enum(['super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const rejectSchema = z.object({
  reason: z.string().trim().min(3, 'reason is required').max(500)
});

export const removeSchema = z.object({
  reason: z.string().trim().min(3, 'reason is required').max(500)
});

export const searchCandidatesSchema = z.object({
  q: z.string().trim().min(3, 'search term must be at least 3 characters').max(120),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive()
});
