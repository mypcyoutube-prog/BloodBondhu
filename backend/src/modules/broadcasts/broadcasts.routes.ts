import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole, requireSuperAdmin } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import * as ctrl from './broadcasts.controller';
import { createBroadcastSchema, idParamSchema, listQuerySchema, rejectBroadcastSchema } from './broadcasts.schema';

const router = Router();

router.use(authenticate);

router.post(
  '/broadcasts',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'),
  validate(createBroadcastSchema),
  ctrl.create
);

router.get(
  '/broadcasts',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'),
  validate(listQuerySchema, 'query'),
  ctrl.list
);

router.get('/broadcasts/pending', requireSuperAdmin, ctrl.listPending);

router.post('/broadcasts/:id/approve', requireSuperAdmin, validate(idParamSchema, 'params'), ctrl.approve);

router.post(
  '/broadcasts/:id/reject',
  requireSuperAdmin,
  validate(idParamSchema, 'params'),
  validate(rejectBroadcastSchema),
  ctrl.reject
);

export default router;
