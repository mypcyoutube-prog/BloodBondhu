import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';
import { validate } from '../../middleware/validate';
import { deletionOtpLimiter } from '../../middleware/rateLimit';
import { ok } from '../../utils/response';
import { publicConfirmDeletion, publicRequestDeletion } from '../users/users.service';
import {
  publicRequests,
  publicRequestDetail,
  publicHospitals,
  publicEvents,
  createVolunteer,
  volunteerSchema
} from './public.service';

const router = Router();

const listQuery = z.object({
  blood_group: z.string().trim().max(4).optional(),
  district_id: z.coerce.number().int().positive().optional(),
  is_urgent: z.coerce.boolean().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(30).default(20)
});

const idParam = z.object({ id: z.coerce.number().int().positive() });

const hospitalQuery = z.object({
  district_id: z.coerce.number().int().positive().optional(),
  type: z.enum(['hospital', 'blood_bank', 'clinic']).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(20)
});

const eventsQuery = z.object({
  district_id: z.coerce.number().int().positive().optional(),
  days: z.coerce.number().int().min(1).max(365).default(60)
});

router.get(
  '/requests',
  validate(listQuery, 'query'),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      blood_group?: string;
      district_id?: number;
      is_urgent?: boolean;
      page: number;
      limit: number;
    };
    ok(res, await publicRequests(q));
  })
);

router.get(
  '/requests/:id',
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    ok(res, await publicRequestDetail(Number(req.params.id)));
  })
);

router.get(
  '/hospitals',
  validate(hospitalQuery, 'query'),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as {
      district_id?: number;
      type?: string;
      q?: string;
      page: number;
      limit: number;
    };
    ok(res, await publicHospitals(q));
  })
);

router.get(
  '/events',
  validate(eventsQuery, 'query'),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as { district_id?: number; days: number };
    ok(res, { items: await publicEvents(q) });
  })
);

const phoneSchema = z.object({ phone: z.string().trim().min(6).max(20) });
const phoneOtpSchema = z.object({
  phone: z.string().trim().min(6).max(20),
  otp: z.string().trim().regex(/^\d{4,8}$/)
});

/* Web (no-app) account deletion: ownership is proven with an OTP code sent
   to the account's phone/email. Password accounts can also confirm here —
   a verified code is equivalent-strength proof of ownership. */
router.post(
  '/delete-account/request',
  deletionOtpLimiter,
  validate(phoneSchema),
  asyncHandler(async (req, res) => {
    ok(res, await publicRequestDeletion((req.body as { phone: string }).phone));
  })
);

router.post(
  '/delete-account/confirm',
  deletionOtpLimiter,
  validate(phoneOtpSchema),
  asyncHandler(async (req, res) => {
    const { phone, otp } = req.body as { phone: string; otp: string };
    ok(res, await publicConfirmDeletion(phone, otp));
  })
);

router.post(
  '/volunteer',
  validate(volunteerSchema),
  asyncHandler(async (req, res) => {
    await createVolunteer(req.body);
    ok(res, { received: true });
  })
);

export default router;
