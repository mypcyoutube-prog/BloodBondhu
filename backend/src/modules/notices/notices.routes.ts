import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import { noticesLimiter } from '../../middleware/rateLimit';
import * as ctrl from './notices.controller';
import {
  adminListQuerySchema,
  createSchema,
  decisionSchema,
  deleteSchema,
  idParamSchema,
  listQuerySchema,
  publicListQuerySchema,
  updateSchema
} from './notices.schema';

const MODERATOR_ROLES = [
  'super_admin',
  'district_leader',
  'district_assistant',
  'upazila_mod',
  'union_mod'
] as const;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const userRouter = Router();
userRouter.get('/notices', authenticate, validate(listQuerySchema, 'query'), ctrl.list);
userRouter.get('/notices/unread-count', authenticate, ctrl.unreadCount);
userRouter.get('/notices/:id', authenticate, validate(idParamSchema, 'params'), ctrl.detail);
userRouter.post(
  '/notices/:id/read',
  authenticate,
  noticesLimiter,
  validate(idParamSchema, 'params'),
  ctrl.markRead
);

const adminRouter = Router();
adminRouter.use(authenticate);
adminRouter.get(
  '/notices',
  requireRole(...MODERATOR_ROLES),
  validate(adminListQuerySchema, 'query'),
  ctrl.adminList
);
adminRouter.post(
  '/notices',
  requireRole(...MODERATOR_ROLES),
  noticesLimiter,
  validate(createSchema),
  ctrl.create
);
adminRouter.post(
  '/notices/image',
  requireRole(...MODERATOR_ROLES),
  noticesLimiter,
  upload.single('image'),
  ctrl.uploadImage
);
adminRouter.put(
  '/notices/:id',
  requireRole(...MODERATOR_ROLES),
  noticesLimiter,
  validate(idParamSchema, 'params'),
  validate(updateSchema),
  ctrl.update
);
adminRouter.post('/notices/:id/pin', requireRole(...MODERATOR_ROLES), noticesLimiter, validate(idParamSchema, 'params'), ctrl.pin);
adminRouter.post('/notices/:id/unpin', requireRole(...MODERATOR_ROLES), noticesLimiter, validate(idParamSchema, 'params'), ctrl.unpin);
adminRouter.post('/notices/:id/hide', requireRole(...MODERATOR_ROLES), noticesLimiter, validate(idParamSchema, 'params'), ctrl.hide);
adminRouter.post('/notices/:id/restore', requireRole(...MODERATOR_ROLES), noticesLimiter, validate(idParamSchema, 'params'), ctrl.restore);
adminRouter.post(
  '/notices/:id/approve',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod'),
  noticesLimiter,
  validate(idParamSchema, 'params'),
  ctrl.approve
);
adminRouter.post(
  '/notices/:id/reject',
  requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod'),
  noticesLimiter,
  validate(idParamSchema, 'params'),
  validate(decisionSchema),
  ctrl.reject
);
adminRouter.delete(
  '/notices/:id',
  requireRole(...MODERATOR_ROLES),
  noticesLimiter,
  validate(idParamSchema, 'params'),
  validate(deleteSchema),
  ctrl.remove
);

const publicRouter = Router();
publicRouter.get('/notices', validate(publicListQuerySchema, 'query'), ctrl.publicList);

export { userRouter as noticesUserRoutes, adminRouter as noticesAdminRoutes, publicRouter as noticesPublicRoutes };
