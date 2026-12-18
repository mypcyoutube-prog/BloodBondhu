import { z } from 'zod';

const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z
      .union([z.literal(''), z.string().trim().email().max(255)])
      .optional()
      .transform((v) => (v === '' ? null : v)),
    gender: z.enum(['male', 'female', 'other']).optional(),
    birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    blood_group: z.enum(bloodGroups).optional(),
    photo_url: z.string().max(500).nullable().optional(),
    address_line: z.string().trim().max(255).nullable().optional(),
    village_ward: z.string().trim().max(120).nullable().optional(),
    health_notes: z.string().trim().max(500).nullable().optional(),
    exercises_regularly: z.boolean().nullable().optional(),
    language: z.enum(['bn', 'en']).optional(),
    theme: z.enum(['system', 'light', 'dark']).optional(),
    push_enabled: z.boolean().optional(),
    push_prefs: z.record(z.boolean()).nullable().optional(),
    district_id: z.coerce.number().int().positive().optional(),
    upazila_id: z.coerce.number().int().positive().optional(),
    union_id: z.coerce.number().int().positive().nullable().optional(),
    weight_kg: z.coerce.number().int().min(20).max(200).nullable().optional(),
    is_diabetic: z.boolean().nullable().optional(),
    is_hypertensive: z.boolean().nullable().optional(),
    consent_donor_listing: z.boolean().optional(),
    consent_contact: z.boolean().optional(),
    consent_notifications: z.boolean().optional()
  })
  .strict();

export const availabilitySchema = z.object({ is_available: z.boolean() }).strict();

export const lastDonationSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    volume_ml: z.coerce
      .number()
      .int('volume_ml must be a whole number')
      .refine((v) => v === 350 || v === 450, { message: 'volume_ml must be 350 or 450' })
      .nullable()
      .optional()
  })
  .strict();

export const deleteAccountSchema = z
  .object({
    reason: z.string().trim().max(500).optional(),
    // Required when the account has a password (web parity: confirm before
    // the 30-day deletion starts). Accounts without a password hash confirm
    // with the OTP code from POST /users/me/deletion-otp instead.
    password: z.string().min(1).max(128).optional(),
    otp: z.string().trim().regex(/^\d{4,8}$/).optional()
  })
  .strict();

export const deletionOtpSchema = z.object({}).strict();

export const recordDonationSchema = z
  .object({
    donated_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    request_id: z.coerce.number().int().positive().optional(),
    notes: z.string().trim().max(255).optional()
  })
  .strict();

export const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

export const listUsersQuerySchema = z.object({
  blood_group: z.enum(bloodGroups).optional(),
  status: z.enum(['active', 'suspended', 'removed']).optional(),
  is_verified: z.coerce.boolean().optional(),
  district_id: z.coerce.number().int().positive().optional(),
  upazila_id: z.coerce.number().int().positive().optional(),
  union_id: z.coerce.number().int().positive().optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(20)
});

export const suspendSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();

export const deleteRequestSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(20)
});
