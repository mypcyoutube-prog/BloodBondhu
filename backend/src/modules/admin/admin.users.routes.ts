import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { requireRole } from '../roles/scope.middleware';
import * as ctrl from './admin.users.controller';
import {
  availabilitySchema,
  deleteRequestSchema,
  idParamSchema,
  listUsersQuerySchema,
  suspendSchema
} from '../users/users.schema';

const router = Router();

router.use(authenticate);

router.get('/users', requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'), validate(listUsersQuerySchema, 'query'), ctrl.list);

router.get('/users/:id', requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'), validate(idParamSchema, 'params'), ctrl.detail);

router.post('/users/:id/verify', requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'), validate(idParamSchema, 'params'), ctrl.verify);

router.post('/users/:id/availability', requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'), validate(idParamSchema, 'params'), validate(availabilitySchema), ctrl.setAvailability);

router.post('/users/:id/suspend', requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'), validate(idParamSchema, 'params'), validate(suspendSchema), ctrl.suspend);

router.post('/users/:id/unsuspend', requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'), validate(idParamSchema, 'params'), ctrl.unsuspend);

router.post('/users/:id/delete-request', requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'), validate(idParamSchema, 'params'), validate(deleteRequestSchema), ctrl.requestDelete);

// owner only (service enforces it too): issue a temporary password.
router.post('/users/:id/temporary-password', requireRole('owner', 'district_moderator', 'volunteer', 'upazila_moderator', 'union_mod'), validate(idParamSchema, 'params'), ctrl.tempPassword);

export default router;
