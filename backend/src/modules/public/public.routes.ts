import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/asyncHandler';
import { validate } from '../../middleware/validate';
import { ok } from '../../utils/response';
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
  type: z.enum(['hospital', 'blood_bank', 'diagnostic']).optional(),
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

router.post(
  '/volunteer',
  validate(volunteerSchema),
  asyncHandler(async (req, res) => {
    await createVolunteer(req.body);
    ok(res, { received: true });
  })
);

export default router;
