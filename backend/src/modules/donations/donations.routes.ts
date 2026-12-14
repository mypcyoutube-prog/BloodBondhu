import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { recordDonation } from './donations.service';
import { recordDonationSchema } from '../users/users.schema';

const router = Router();

router.post(
  '/',
  authenticate,
  validate(recordDonationSchema),
  asyncHandler(async (req, res) => {
    const result = await recordDonation(
      req.user!.id,
      req.body as { donated_at: string; request_id?: number; notes?: string },
      req.ip ?? null
    );
    ok(res, result, 201);
  })
);

export default router;
