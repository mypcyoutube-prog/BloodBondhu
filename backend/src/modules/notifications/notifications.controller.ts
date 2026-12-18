import { Request, Response } from 'express';
import { AppError } from '../../utils/AppError';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import * as service from './notifications.service';

export const list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const unreadOnly = req.query.unread === 'true';
  const type = typeof req.query.type === 'string' ? req.query.type : undefined;
  const { items, total, unread } = await service.listForUser(req.user!.id, page, limit, {
    unread: unreadOnly,
    type
  });
  ok(res, { items, page, limit, total }, 200, { unread_count: unread });
});

export const markRead = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = Number(req.params.id);
  const found = await service.markRead(req.user!.id, id);
  if (!found) throw new AppError(404, 'not_found', 'Notification not found');
  ok(res, { id, is_read: true });
});

export const markAllRead = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const updated = await service.markAllRead(req.user!.id);
  ok(res, { updated });
});

export const remove = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const id = Number(req.params.id);
  const found = await service.removeOwn(req.user!.id, id);
  if (!found) throw new AppError(404, 'not_found', 'Notification not found');
  ok(res, { id, deleted: true });
});
