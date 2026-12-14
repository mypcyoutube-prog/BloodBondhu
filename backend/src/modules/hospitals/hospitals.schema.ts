import { z } from 'zod';

export const listQuerySchema = z.object({
  district_id: z.coerce.number().int().positive().optional(),
  upazila_id: z.coerce.number().int().positive().optional(),
  type: z.enum(['hospital', 'blood_bank', 'clinic']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

export const upsertSchema = z
  .object({
    name_bn: z.string().trim().min(2).max(160),
    name_en: z.string().trim().min(2).max(160),
    type: z.enum(['hospital', 'blood_bank', 'clinic']).default('hospital'),
    district_id: z.coerce.number().int().positive(),
    upazila_id: z.coerce.number().int().positive(),
    union_id: z.coerce.number().int().positive().nullable().optional(),
    address: z.string().trim().max(255).optional(),
    phone: z.string().trim().max(16).optional(),
    map_link: z.string().trim().max(500).optional()
  })
  .strict();

export const patchSchema = upsertSchema.partial().strict();
