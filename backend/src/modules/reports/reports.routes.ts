import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import * as ctrl from './reports.controller';
import { idParamSchema, listQuerySchema, reviewSchema, userReportSchema } from './reports.schema';

const MOD_ROLES = ['super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'] as const;

const router = Router();

router.use(authenticate);

router.get(
  '/reports',
  requireRole(...MOD_ROLES),
  validate(listQuerySchema, 'query'),
  ctrl.list
);

router.post(
  '/reports/:id/review',
  requireRole(...MOD_ROLES),
  validate(idParamSchema, 'params'),
  validate(reviewSchema),
  ctrl.review
);

export default router;

/* Mounted at /api/v1/users so authenticated users can report another user. */
export const userReportRoutes = Router();
userReportRoutes.use(authenticate);
userReportRoutes.post('/:id/report', validate(idParamSchema, 'params'), validate(userReportSchema), ctrl.reportUser);

/* Mounted at /api/v1/hospitals so authenticated users can submit a correction. */
export const hospitalReportRoutes = Router();
hospitalReportRoutes.use(authenticate);
hospitalReportRoutes.post(
  '/:id/report',
  validate(idParamSchema, 'params'),
  validate(userReportSchema),
  ctrl.reportHospital
);
