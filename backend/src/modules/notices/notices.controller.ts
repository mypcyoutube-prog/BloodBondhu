import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { AppError } from '../../utils/AppError';
import { scopeOf } from '../roles/scope.middleware';
import { assertValidImage, photoStorage } from '../users/photo.service';
import * as service from './notices.service';

function limitOf(req: Request, fallback = 20): number {
  const n = Number(req.query.limit ?? fallback);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 50) : fallback;
}

export const list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const area = await service.getAreaForUser(req.user!.id);
  const display =
    req.query.display === 'banner' || req.query.display === 'ticker' ? String(req.query.display) : undefined;
  const result = await service.listForUser(
    area,
    {
      type: req.query.type ? String(req.query.type) : undefined,
      display: display as 'banner' | 'ticker' | undefined
    },
    limitOf(req),
    req.query.cursor ? String(req.query.cursor) : undefined
  );
  ok(res, result);
});

export const detail = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const area = await service.getAreaForUser(req.user!.id);
  ok(res, await service.getForUser(Number(req.params.id), area));
});

export const markRead = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  await service.markRead(req.user!.id, Number(req.params.id));
  ok(res, { id: Number(req.params.id), read: true });
});

export const unreadCount = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  ok(res, { unread: await service.unreadCountForUser(req.user!.id) });
});

export const publicList = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const districtId = req.query.district_id !== undefined ? Number(req.query.district_id) : undefined;
  const display =
    req.query.display === 'banner' || req.query.display === 'ticker' || req.query.display === 'none'
      ? (req.query.display as 'none' | 'banner' | 'ticker')
      : undefined;
  const limitRaw = Number(req.query.limit ?? 10);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 20) : 10;
  res.set('Cache-Control', 'public, max-age=60');
  ok(res, await service.listPublic(districtId, limit, display));
});

export const uploadImage = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const file = req.file;
  if (!file) {
    throw new AppError(422, 'file_required', 'Attach an image file in the image field');
  }
  assertValidImage(file.mimetype, file.size);
  const url = await photoStorage.save(file.buffer, file.originalname);
  ok(res, { image_url: url });
});

export const adminList = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const { items, total } = await service.adminList(
    scopeOf(req),
    {
      status: req.query.status ? String(req.query.status) : undefined,
      type: req.query.type ? String(req.query.type) : undefined,
      scope: req.query.scope ? String(req.query.scope) : undefined,
      from: req.query.from ? new Date(String(req.query.from)) : undefined,
      to: req.query.to ? new Date(String(req.query.to)) : undefined,
      q: req.query.q ? String(req.query.q) : undefined
    },
    page,
    limit
  );
  ok(res, { items, page, limit, total });
});

export const create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const notice = await service.create(
    { id: req.user!.id, assignments: scopeOf(req), ip: req.ip },
    req.body
  );
  ok(res, notice, 201);
});

export const update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const notice = await service.update(
    { id: req.user!.id, assignments: scopeOf(req), ip: req.ip },
    Number(req.params.id),
    req.body
  );
  ok(res, notice);
});

export const pin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  ok(res, await service.setPinned({ id: req.user!.id, assignments: scopeOf(req), ip: req.ip }, Number(req.params.id), true));
});

export const unpin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  ok(res, await service.setPinned({ id: req.user!.id, assignments: scopeOf(req), ip: req.ip }, Number(req.params.id), false));
});

export const hide = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  ok(res, await service.setHidden({ id: req.user!.id, assignments: scopeOf(req), ip: req.ip }, Number(req.params.id), true));
});

export const restore = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  ok(res, await service.setHidden({ id: req.user!.id, assignments: scopeOf(req), ip: req.ip }, Number(req.params.id), false));
});

export const approve = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  ok(res, await service.decide({ id: req.user!.id, assignments: scopeOf(req), ip: req.ip }, Number(req.params.id), 'approved'));
});

export const reject = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  ok(res, await service.decide({ id: req.user!.id, assignments: scopeOf(req), ip: req.ip }, Number(req.params.id), 'rejected', req.body?.reason));
});

export const remove = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  await service.softDelete({ id: req.user!.id, assignments: scopeOf(req), ip: req.ip }, Number(req.params.id), req.body?.reason);
  ok(res, { id: Number(req.params.id), deleted: true });
});
