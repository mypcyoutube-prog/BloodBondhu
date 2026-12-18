import { z } from 'zod';

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  unread: z.coerce.boolean().optional(),
  type: z.string().trim().min(1).max(40).optional()
});

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

export const adminListQuerySchema = z.object({
  type: z.string().trim().min(1).max(40).optional(),
  days: z.coerce.number().int().min(1).max(90).default(7),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});
