import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import * as service from './settings.service';

export const get = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  ok(res, { items: await service.listSettings() });
});

export const update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const items = await service.updateSettings(req.user!.id, req.body.settings);
  ok(res, { items });
});
