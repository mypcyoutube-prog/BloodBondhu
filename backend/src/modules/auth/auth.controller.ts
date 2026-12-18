import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import * as authService from './auth.service';
import * as otpService from './otp.service';

export const verifyToken = asyncHandler(async (req: Request, res: Response) => {
  const { idToken, deviceInfo } = req.body;
  const result = await authService.loginWithFirebase(idToken, deviceInfo);
  ok(res, result);
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const deviceInfo = req.get('user-agent') ?? undefined;
  const result = await authService.register(req.body, deviceInfo);
  ok(res, result, 201);
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken, deviceInfo } = req.body;
  const result = await authService.refresh(refreshToken, deviceInfo);
  ok(res, result);
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await authService.logout(req.body.refreshToken);
  ok(res, { loggedOut: true });
});

export const logoutAll = asyncHandler(async (req: Request, res: Response) => {
  await authService.logoutAll(req.user!.id);
  ok(res, { loggedOut: true });
});

export const saveFcmToken = asyncHandler(async (req: Request, res: Response) => {
  await authService.saveFcmToken(req.user!.id, req.body.fcmToken);
  ok(res, { saved: true });
});

export const removeFcmToken = asyncHandler(async (req: Request, res: Response) => {
  await authService.removeFcmToken(req.user!.id);
  ok(res, { removed: true });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.me(req.user!.id);
  ok(res, result);
});

export const devLogin = asyncHandler(async (req: Request, res: Response) => {
  const deviceInfo = req.get('user-agent') ?? undefined;
  const result = await authService.devLogin(req.body.phone, deviceInfo);
  ok(res, result);
});

export const adminLogin = asyncHandler(async (req: Request, res: Response) => {
  const deviceInfo = req.get('user-agent') ?? undefined;
  const result = await authService.adminLogin(req.body.phone, req.body.password, deviceInfo);
  ok(res, result);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const deviceInfo = req.get('user-agent') ?? undefined;
  const result = await authService.login(
    req.body.identifier ?? req.body.phone,
    req.body.password,
    deviceInfo,
    req.ip ?? null
  );
  ok(res, result);
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const result = await otpService.requestPasswordReset(req.body.identifier ?? req.body.phone);
  ok(res, result);
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const result = await otpService.resetPassword(
    req.body.identifier ?? req.body.phone,
    req.body.code,
    req.body.new_password
  );
  ok(res, result);
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  const { current_password, new_password, keep_refresh_token } = req.body;
  const result = await authService.changePassword(
    req.user!.id,
    current_password,
    new_password,
    keep_refresh_token
  );
  ok(res, result);
});

export const otpRequest = asyncHandler(async (req: Request, res: Response) => {
  const result = await otpService.requestOtp(req.body.phone);
  ok(res, result);
});

export const otpVerify = asyncHandler(async (req: Request, res: Response) => {
  const deviceInfo = req.get('user-agent') ?? undefined;
  const result = await otpService.verifyOtp(req.body.phone, req.body.code, deviceInfo);
  ok(res, result);
});

export const acceptPolicy = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.acceptPolicy(req.user!.id);
  ok(res, result);
});
