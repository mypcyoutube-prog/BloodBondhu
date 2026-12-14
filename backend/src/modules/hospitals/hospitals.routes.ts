import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole, requireSuperAdmin } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import * as ctrl from './hospitals.controller';
import { idParamSchema, listQuerySchema, patchSchema, upsertSchema } from './hospitals.schema';

const publicRouter = Router();
publicRouter.use(authenticate);
publicRouter.get('/', validate(listQuerySchema, 'query'), ctrl.list);

const adminRouter = Router();
adminRouter.use(authenticate);
adminRouter.post(
  '/hospitals',
  requireRole('super_admin', 'district_leader', 'district_assistant'),
  validate(upsertSchema),
  ctrl.create
);
adminRouter.patch(
  '/hospitals/:id',
  requireRole('super_admin', 'district_leader', 'district_assistant'),
  validate(idParamSchema, 'params'),
  validate(patchSchema),
  ctrl.update
);
adminRouter.delete('/hospitals/:id', requireSuperAdmin, validate(idParamSchema, 'params'), ctrl.deactivate);

export { publicRouter as hospitalsPublicRoutes, adminRouter as hospitalsAdminRoutes };
