import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole, requireSuperAdmin } from './scope.middleware';
import { validate } from '../../middleware/validate';
import * as ctrl from './roles.controller';
import {
  idParamSchema,
  listAssignmentsSchema,
  proposeAssignmentSchema,
  rejectSchema,
  removeSchema
} from './roles.schema';

const router = Router();

router.post(
  '/assignments',
  authenticate,
  requireRole('owner', 'district_moderator', 'upazila_moderator'),
  validate(proposeAssignmentSchema),
  ctrl.propose
);

router.get(
  '/assignments',
  authenticate,
  requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'),
  validate(listAssignmentsSchema, 'query'),
  ctrl.list
);

router.get('/assignments/pending', authenticate, requireSuperAdmin, ctrl.pending);

router.post(
  '/assignments/:id/approve',
  authenticate,
  requireSuperAdmin,
  validate(idParamSchema, 'params'),
  ctrl.approve
);

router.post(
  '/assignments/:id/reject',
  authenticate,
  requireSuperAdmin,
  validate(idParamSchema, 'params'),
  validate(rejectSchema),
  ctrl.reject
);

router.post(
  '/assignments/:id/remove',
  authenticate,
  requireRole('owner', 'district_moderator', 'upazila_moderator', 'union_mod'),
  validate(idParamSchema, 'params'),
  validate(removeSchema),
  ctrl.remove
);

router.get(
  '/users/search-candidates',
  authenticate,
  requireRole('owner', 'district_moderator', 'upazila_moderator'),
  ctrl.searchCandidates
);

router.get('/roles/my', authenticate, ctrl.myRoles);

export default router;
