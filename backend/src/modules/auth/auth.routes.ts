import { Router } from 'express';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/auth';
import { authLimiter } from '../../middleware/rateLimit';
import { validate } from '../../middleware/validate';
import * as ctrl from './auth.controller';
import {
  adminLoginSchema,
  changePasswordSchema,
  devLoginSchema,
  forgotPasswordSchema,
  fcmTokenSchema,
  loginSchema,
  logoutSchema,
  otpRequestSchema,
  otpVerifySchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  verifyTokenSchema
} from './auth.schema';

const router = Router();

router.post('/verify-token', authLimiter, validate(verifyTokenSchema), ctrl.verifyToken);
router.post('/register', authLimiter, validate(registerSchema), ctrl.register);
router.post('/refresh', authLimiter, validate(refreshSchema), ctrl.refresh);
router.post('/logout', authLimiter, validate(logoutSchema), ctrl.logout);
router.post('/logout-all', authenticate, ctrl.logoutAll);
router.post('/fcm-token', authenticate, validate(fcmTokenSchema), ctrl.saveFcmToken);
router.delete('/fcm-token', authenticate, ctrl.removeFcmToken);
router.get('/me', authenticate, ctrl.me);

// Policy re-consent: records the current policy version on the account after
// the user accepts the updated terms/privacy text (requires_policy_reconsent).
router.post('/accept-policy', authenticate, ctrl.acceptPolicy);

// Password self-service: reset needs an SMS OTP (otp_enabled must be on);
// change-password always works with the current password.
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), ctrl.forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), ctrl.resetPassword);
router.post('/change-password', authLimiter, authenticate, validate(changePasswordSchema), ctrl.changePassword);

// Admin password login (owner): works in production without Firebase OTP.
router.post('/admin-login', authLimiter, validate(adminLoginSchema), ctrl.adminLogin);

// User password login: available when OTP is disabled (registration without OTP sets a password).
router.post('/login', authLimiter, validate(loginSchema), ctrl.login);

// SMS gateway OTP login (enabled from admin settings). Returns 403 otp_disabled when off.
router.post('/otp-request', authLimiter, validate(otpRequestSchema), ctrl.otpRequest);
router.post('/otp-verify', authLimiter, validate(otpVerifySchema), ctrl.otpVerify);

// Dev-only OTP bypass: impossible in production (env.ts refuses to boot).
if (env.NODE_ENV === 'development' && env.DEV_AUTH_BYPASS === 'true') {
  router.post('/dev-login', authLimiter, validate(devLoginSchema), ctrl.devLogin);
}

export default router;
