import { z } from 'zod';

const phoneField = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .refine((v) => /^(\+8801|8801|01)[3-9]\d{8}$/.test(v), {
    message: 'phone must be 01XXXXXXXXX or +8801XXXXXXXXX'
  });

/*
 * Shared password rule (app, web and server must agree):
 * at least 8 chars, one letter and one digit, no common passwords.
 * The server is the final judge.
 */
const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', '12345678', '123456789',
  '1234567890', 'qwerty123', 'qwertyui', 'abcdefgh', '11111111',
  'iloveyou', 'sunshine', 'princess', 'bloodbd', 'bangladesh',
  'rony12345', 'letmein1'
]);

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please enter a valid email address')
  .max(255);

export const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), {
    message: 'Password must contain at least one letter and one digit'
  })
  .refine((v) => !COMMON_PASSWORDS.has(v.toLowerCase()), {
    message: 'This password is too common. Please choose another.'
  });

export const verifyTokenSchema = z.object({
  idToken: z.string().min(20, 'idToken is required'),
  deviceInfo: z.string().max(255).optional()
});

export const consentsSchema = z.object({
  privacy: z.literal(true, { errorMap: () => ({ message: 'Privacy policy consent is required' }) }),
  donor_listing: z.boolean(),
  notifications: z.boolean(),
  age18: z.literal(true, { errorMap: () => ({ message: 'You must confirm you are 18 or older' }) }),
  // Which policy text the user accepted. Optional for old clients; when sent
  // it must match the current policy version (server is the authority).
  policy_version: z.string().trim().min(4).max(20).optional()
});

function ageAtLeast(birthDate: string, years: number): boolean {
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  const age = (now.getTime() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
  return age >= years;
}

export const registerSchema = z
  .object({
    registrationToken: z.string().min(20).optional(),
    phone: phoneField.optional(),
    email: emailField.optional(),
    password: passwordField.optional(),
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    blood_group: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
    gender: z.enum(['male', 'female', 'other']),
    birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'birth_date must be YYYY-MM-DD'),
    district_id: z.coerce.number().int().positive(),
    upazila_id: z.coerce.number().int().positive(),
    union_id: z.coerce.number().int().positive().nullish(),
    village_ward: z.string().trim().min(1).max(120).optional(),
    health_notes: z.string().trim().max(500).optional(),
    exercises_regularly: z.boolean().nullish(),
    last_donation_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'last_donation_date must be YYYY-MM-DD')
      .nullish(),
    last_donation_volume_ml: z.coerce
      .number()
      .int('last_donation_volume_ml must be a whole number')
      .refine((v) => v === 350 || v === 450, {
        message: 'last_donation_volume_ml must be 350 or 450'
      })
      .nullish(),
    weight_kg: z.coerce
      .number()
      .int('weight_kg must be a whole number')
      .min(20, 'weight_kg must be at least 20')
      .max(200, 'weight_kg must be at most 200')
      .optional(),
    address_line: z.string().trim().min(1).max(255).optional(),
    is_available: z.boolean().default(true),
    consents: consentsSchema
  })
  .superRefine((data, ctx) => {
    if (!data.registrationToken && !data.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phone'],
        message: 'phone is required when registrationToken is absent'
      });
    }
    if (!ageAtLeast(data.birth_date, 18)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['birth_date'],
        message: 'You must be at least 18 years old to register'
      });
    }
    const dob = new Date(data.birth_date);
    if (!Number.isNaN(dob.getTime()) && dob > new Date()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['birth_date'], message: 'birth_date cannot be in the future' });
    }
  });

export const refreshSchema = z.object({
  refreshToken: z.string().min(20, 'refreshToken is required'),
  deviceInfo: z.string().max(255).optional()
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(20)
});

export const fcmTokenSchema = z.object({
  fcmToken: z.string().min(10).max(255)
});

export const devLoginSchema = z.object({
  phone: z.string().min(10).max(20)
});

export const adminLoginSchema = z.object({
  phone: phoneField,
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  deviceInfo: z.string().max(255).optional()
});

// Login accepts a phone number or an email address as the identifier.
export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3, 'Phone or email is required').max(255).optional(),
    phone: phoneField.optional(),
    password: z.string().min(1, 'Password is required').max(128),
    deviceInfo: z.string().max(255).optional()
  })
  .superRefine((data, ctx) => {
    if (!data.identifier && !data.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message: 'Phone number or email is required'
      });
    }
  });

export const otpRequestSchema = z.object({
  phone: phoneField
});

export const otpVerifySchema = z.object({
  phone: phoneField,
  code: z.string().regex(/^\d{4,8}$/, 'code must be 4-8 digits'),
  deviceInfo: z.string().max(255).optional()
});

// Forgot password / reset accept an email address or a phone number.
export const forgotPasswordSchema = z
  .object({
    identifier: z.string().trim().min(3).max(255).optional(),
    phone: phoneField.optional()
  })
  .superRefine((data, ctx) => {
    if (!data.identifier && !data.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message: 'Email address or phone number is required'
      });
    }
  });

export const resetPasswordSchema = z
  .object({
    identifier: z.string().trim().min(3).max(255).optional(),
    phone: phoneField.optional(),
    code: z.string().regex(/^\d{4,8}$/, 'code must be 4-8 digits'),
    new_password: passwordField
  })
  .superRefine((data, ctx) => {
    if (!data.identifier && !data.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message: 'Email address or phone number is required'
      });
    }
  });

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required').max(128),
  new_password: passwordField,
  keep_refresh_token: z.string().min(20).optional()
});

export type RegisterInput = z.infer<typeof registerSchema>;
