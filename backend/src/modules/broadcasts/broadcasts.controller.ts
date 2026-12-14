import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { scopeOf } from '../roles/scope.middleware';
import * as service from './broadcasts.service';

export const create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const broadcast = await service.createBroadcast(
    { id: req.user!.id, assignments: scopeOf(req), ip: req.ip },
    req.body
  );
  ok(res, broadcast, 201);
});

export const listPending = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  const items = await service.listPending();
  ok(res, { items, total: items.length });
});

export const approve = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const broadcast = await service.approve(Number(req.params.id), req.user!.id, req.ip);
  ok(res, broadcast);
});

export const reject = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const broadcast = await service.reject(Number(req.params.id), req.user!.id, req.body.reason, req.ip);
  ok(res, broadcast);
});

export const list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const status = req.query.status as string | undefined;
  const { items, total } = await service.listHistory(scopeOf(req), status, page, limit);
  ok(res, { items, page, limit, total });
});
