import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole, requireSuperAdmin } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import * as ctrl from './moderation.controller';
import { adminListQuerySchema, idParamSchema, reasonSchema } from './requests.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/requests',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'),
  validate(adminListQuerySchema, 'query'),
  ctrl.list
);

router.post(
  '/requests/:id/hide',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'),
  validate(idParamSchema, 'params'),
  validate(reasonSchema),
  ctrl.hide
);

router.post(
  '/requests/:id/restore',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'),
  validate(idParamSchema, 'params'),
  ctrl.restore
);

router.post(
  '/requests/:id/delete-request',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'),
  validate(idParamSchema, 'params'),
  validate(reasonSchema),
  ctrl.createDeleteRequest
);

router.get(
  '/delete-requests',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'),
  ctrl.listDeleteRequests
);

router.post(
  '/delete-requests/:id/approve',
  requireSuperAdmin,
  validate(idParamSchema, 'params'),
  ctrl.approveDeleteRequest
);

router.post(
  '/delete-requests/:id/reject',
  requireSuperAdmin,
  validate(idParamSchema, 'params'),
  validate(reasonSchema),
  ctrl.rejectDeleteRequest
);

router.post('/requests/:id/purge', requireSuperAdmin, validate(idParamSchema, 'params'), ctrl.purge);

export default router;
