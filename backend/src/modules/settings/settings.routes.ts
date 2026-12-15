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

const testSmsSchema = z.object({ phone: z.string().min(6).max(20) }).strict();

router.post('/settings/test-sms', requireSuperAdmin, validate(testSmsSchema), ctrl.testSms);

const testEmailSchema = z.object({ email: z.string().email().max(255) }).strict();

router.post('/settings/test-email', requireSuperAdmin, validate(testEmailSchema), ctrl.testEmail);

export default router;
