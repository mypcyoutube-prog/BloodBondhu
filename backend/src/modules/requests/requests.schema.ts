import { z } from 'zod';
import { BLOOD_GROUPS } from './requests.constants';

const bloodGroup = z.enum(BLOOD_GROUPS);

export const createRequestSchema = z
  .object({
    patient_name: z.string().trim().max(120).optional(),
    blood_group: bloodGroup,
    bags: z.coerce.number().int().min(1).max(10),
    hospital_id: z.coerce.number().int().positive().optional(),
    hospital_name: z.string().trim().min(2).max(160).optional(),
    district_id: z.coerce.number().int().positive(),
    upazila_id: z.coerce.number().int().positive(),
    union_id: z.coerce.number().int().positive().optional(),
    contact_phone: z.string().regex(/^\+8801[3-9][0-9]{8}$/, 'Phone must be in +8801XXXXXXXXX format'),
    note: z.string().trim().max(500).optional(),
    is_urgent: z.coerce.boolean().default(false),
    needed_by: z.string().min(10)
  })
  .strict();

export const feedQuerySchema = z.object({
  blood_group: bloodGroup.optional(),
  district_id: z.coerce.number().int().positive().optional(),
  upazila_id: z.coerce.number().int().positive().optional(),
  union_id: z.coerce.number().int().positive().optional(),
  is_urgent: z.coerce.boolean().optional(),
  status: z.enum(['active', 'fulfilled']).default('active'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(20)
});

export const updateRequestSchema = z
  .object({
    patient_name: z.string().trim().max(120).optional(),
    bags: z.coerce.number().int().min(1).max(10).optional(),
    hospital_id: z.coerce.number().int().positive().nullable().optional(),
    hospital_name: z.string().trim().min(2).max(160).optional(),
    district_id: z.coerce.number().int().positive().optional(),
    upazila_id: z.coerce.number().int().positive().optional(),
    union_id: z.coerce.number().int().positive().nullable().optional(),
    contact_phone: z.string().regex(/^\+8801[3-9][0-9]{8}$/).optional(),
    note: z.string().trim().max(500).nullable().optional(),
    is_urgent: z.coerce.boolean().optional(),
    needed_by: z.string().min(10).optional(),
    blood_group: bloodGroup.optional()
  })
  .strict();

export const fulfillSchema = z
  .object({ donor_ids: z.array(z.coerce.number().int().positive()).max(10).default([]) })
  .strict();

export const respondSchema = z
  .object({ message: z.string().trim().max(255).optional() })
  .strict();

export const reasonSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();

export const reportSchema = z
  .object({ reason: z.string().trim().min(3).max(50), details: z.string().trim().max(500).optional() })
  .strict();

export const adminListQuerySchema = z.object({
  status: z.enum(['active', 'hidden', 'delete_requested', 'deleted', 'fulfilled', 'closed']).optional(),
  blood_group: bloodGroup.optional(),
  district_id: z.coerce.number().int().positive().optional(),
  upazila_id: z.coerce.number().int().positive().optional(),
  union_id: z.coerce.number().int().positive().optional(),
  reported: z.coerce.boolean().optional(),
  escalated_level: z.enum(['union', 'upazila', 'district']).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(20)
});

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });
