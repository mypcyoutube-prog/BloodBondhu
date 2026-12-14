import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import * as ctrl from './events.controller';
import { createSchema, decisionSchema, idParamSchema, listQuerySchema } from './events.schema';

const publicRouter = Router();
publicRouter.use(authenticate);
publicRouter.get('/', validate(listQuerySchema, 'query'), ctrl.list);
publicRouter.post('/:id/interest', validate(idParamSchema, 'params'), ctrl.interest);

const adminRouter = Router();
adminRouter.use(authenticate);
adminRouter.get(
  '/events',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'),
  ctrl.listAdmin
);
adminRouter.post(
  '/events',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'),
  validate(createSchema),
  ctrl.create
);
adminRouter.post(
  '/events/:id/approve',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod'),
  validate(idParamSchema, 'params'),
  ctrl.approve
);
adminRouter.post(
  '/events/:id/reject',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod'),
  validate(idParamSchema, 'params'),
  validate(decisionSchema),
  ctrl.reject
);

export { publicRouter as eventsPublicRoutes, adminRouter as eventsAdminRoutes };
