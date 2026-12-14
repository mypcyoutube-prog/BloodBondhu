import { z } from 'zod';

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

export const listQuerySchema = z.object({
  status: z.enum(['pending', 'reviewed', 'dismissed']).default('pending'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const reviewSchema = z
  .object({
    action: z.enum(['dismiss', 'hide_request', 'suspend_user', 'escalate']),
    note: z.string().trim().max(500).optional()
  })
  .strict();

export const userReportSchema = z
  .object({
    reason: z.string().trim().min(3).max(50),
    details: z.string().trim().max(500).optional()
  })
  .strict();
