import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth';
import { requireSuperAdmin } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import * as ctrl from './settings.controller';

const router = Router();

const updateSchema = z
  .object({
    settings: z.record(z.union([z.string(), z.number(), z.boolean()]))
  })
  .strict();

router.use(authenticate);

router.get('/settings', requireSuperAdmin, ctrl.get);

router.put('/settings', requireSuperAdmin, validate(updateSchema), ctrl.update);

export default router;
