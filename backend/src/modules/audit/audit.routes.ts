import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole, requireSuperAdmin } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import * as ctrl from './audit.controller';
import { listQuerySchema } from './audit.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/audit-logs',
  requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'),
  validate(listQuerySchema, 'query'),
  ctrl.list
);

router.get('/audit-logs/export', requireSuperAdmin, validate(listQuerySchema, 'query'), ctrl.exportCsv);

export default router;
