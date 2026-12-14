import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { scopeOf } from '../roles/scope.middleware';
import * as service from './hospitals.service';

export const list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const { items, total } = await service.list(
    {
      district_id: req.query.district_id !== undefined ? Number(req.query.district_id) : undefined,
      upazila_id: req.query.upazila_id !== undefined ? Number(req.query.upazila_id) : undefined,
      type: req.query.type as string | undefined,
      q: req.query.q as string | undefined
    },
    page,
    limit
  );
  ok(res, { items, page, limit, total });
});

export const create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const hospital = await service.create(req.user!.id, scopeOf(req), req.body, req.ip);
  ok(res, hospital, 201);
});

export const update = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const hospital = await service.update(req.user!.id, scopeOf(req), Number(req.params.id), req.body, req.ip);
  ok(res, hospital);
});

export const deactivate = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  await service.deactivate(req.user!.id, Number(req.params.id), req.ip);
  ok(res, { id: Number(req.params.id), is_active: false });
});
