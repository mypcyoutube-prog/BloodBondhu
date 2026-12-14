import { z } from 'zod';

export const listQuerySchema = z.object({
  district_id: z.coerce.number().int().positive().optional(),
  upazila_id: z.coerce.number().int().positive().optional(),
  days: z.coerce.number().int().min(1).max(365).default(60),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

export const createSchema = z
  .object({
    title_bn: z.string().trim().min(3).max(160),
    title_en: z.string().trim().max(160).optional(),
    description: z.string().trim().max(5000).optional(),
    event_type: z.enum(['blood_camp', 'awareness']).default('blood_camp'),
    venue: z.string().trim().max(255).optional(),
    district_id: z.coerce.number().int().positive(),
    upazila_id: z.coerce.number().int().positive(),
    union_id: z.coerce.number().int().positive().nullable().optional(),
    starts_at: z.coerce.date(),
    ends_at: z.coerce.date().optional()
  })
  .strict();

export const decisionSchema = z
  .object({ reason: z.string().trim().max(500).optional() })
  .strict();
