import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { writeAudit } from '../audit/audit';
import { sendTestSms } from '../auth/otp.service';
import { sendTestEmail } from '../../utils/mailer';
import * as service from './settings.service';

export const get = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  ok(res, { items: await service.listSettings() });
});

export const update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const items = await service.updateSettings(req.user!.id, req.body.settings);
  ok(res, { items });
});

export const testSms = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  await sendTestSms(req.body.phone);
  await writeAudit({
    actorId: req.user!.id,
    action: 'settings.test_sms',
    targetType: 'settings',
    details: { phone: req.body.phone }
  });
  ok(res, { sent: true });
});

export const testEmail = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  await sendTestEmail(req.body.email);
  await writeAudit({
    actorId: req.user!.id,
    action: 'settings.test_email',
    targetType: 'settings',
    details: { email: req.body.email }
  });
  ok(res, { sent: true });
});
