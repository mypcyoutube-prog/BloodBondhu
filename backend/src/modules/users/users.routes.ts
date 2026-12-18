import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../../middleware/auth';
import { deletionOtpLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import * as ctrl from './users.controller';
import {
  availabilitySchema,
  deleteAccountSchema,
  deletionOtpSchema,
  idParamSchema,
  lastDonationSchema,
  updateProfileSchema
} from './users.schema';

const router = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

router.use(authenticate);

router.get('/me', ctrl.getMe);
router.patch('/me', validate(updateProfileSchema), ctrl.patchMe);
router.patch('/me/availability', validate(availabilitySchema), ctrl.patchAvailability);
router.patch('/me/last-donation', validate(lastDonationSchema), ctrl.patchLastDonation);
router.post('/me/photo', upload.single('photo'), ctrl.uploadPhoto);
router.post('/me/deletion-otp', deletionOtpLimiter, validate(deletionOtpSchema), ctrl.deletionOtp);
router.delete('/me', validate(deleteAccountSchema), ctrl.deleteMe);
router.post('/me/delete-cancel', ctrl.deleteCancel);
router.post('/me/deactivate', ctrl.deactivateMe);
router.post('/me/reactivate', ctrl.reactivateMe);
router.get('/me/donations', ctrl.myDonations);
router.get('/me/badges', ctrl.myBadgesHandler);
router.get('/:id/public', validate(idParamSchema, 'params'), ctrl.getPublicUserHandler);

export default router;
