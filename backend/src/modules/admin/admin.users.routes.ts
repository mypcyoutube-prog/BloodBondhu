import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { requireRole } from '../roles/scope.middleware';
import * as ctrl from './admin.users.controller';
import {
  deleteRequestSchema,
  idParamSchema,
  listUsersQuerySchema,
  suspendSchema
} from '../users/users.schema';

const router = Router();

router.use(authenticate);

router.get('/users', requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'), validate(listUsersQuerySchema, 'query'), ctrl.list);

router.get('/users/:id', requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'), validate(idParamSchema, 'params'), ctrl.detail);

router.post('/users/:id/verify', requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'), validate(idParamSchema, 'params'), ctrl.verify);

router.post('/users/:id/suspend', requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'), validate(idParamSchema, 'params'), validate(suspendSchema), ctrl.suspend);

router.post('/users/:id/unsuspend', requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'), validate(idParamSchema, 'params'), ctrl.unsuspend);

router.post('/users/:id/delete-request', requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'), validate(idParamSchema, 'params'), validate(deleteRequestSchema), ctrl.requestDelete);

// super_admin only (service enforces it too): issue a temporary password.
router.post('/users/:id/temporary-password', requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'), validate(idParamSchema, 'params'), ctrl.tempPassword);

export default router;
