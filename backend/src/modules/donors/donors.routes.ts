import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { revealContact, searchDonors } from './donors.service';

const router = Router();

const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const searchQuerySchema = z.object({
  blood_group: z.enum(bloodGroups),
  district_id: z.coerce.number().int().positive(),
  upazila_id: z.coerce.number().int().positive().optional(),
  union_id: z.coerce.number().int().positive().optional(),
  sadar: z.enum(['district', 'upazila']).optional(),
  available: z.coerce.boolean().default(true),
  eligible_only: z.coerce.boolean().default(true),
  widen: z.coerce.boolean().default(true),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(30).default(20)
});

const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

router.get(
  '/',
  optionalAuth,
  validate(searchQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      blood_group: string;
      district_id: number;
      upazila_id?: number;
      union_id?: number;
      sadar?: 'district' | 'upazila';
      available: boolean;
      eligible_only: boolean;
      widen: boolean;
      page: number;
      limit: number;
    };
    const result = await searchDonors({
      ...q,
      excludeUserId: req.user?.id ?? null
    });
    ok(res, { items: result.items, meta: result.meta });
  })
);

router.post(
  '/:id/contact-request',
  optionalAuth,
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const visitorKey = crypto
      .createHash('sha256')
      .update(req.ip ?? '')
      .digest('hex');
    const result = await revealContact(
      req.user?.id ?? null,
      Number(req.params.id),
      visitorKey
    );
    ok(res, result);
  })
);

export default router;
