import { z } from 'zod';

export const listQuerySchema = z.object({
  actor_id: z.coerce.number().int().positive().optional(),
  action: z.string().trim().max(80).optional(),
  target_type: z.string().trim().max(40).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});
