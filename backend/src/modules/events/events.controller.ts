import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { scopeOf } from '../roles/scope.middleware';
import * as service from './events.service';

export const list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const { items, total } = await service.list(
    {
      district_id: req.query.district_id !== undefined ? Number(req.query.district_id) : undefined,
      upazila_id: req.query.upazila_id !== undefined ? Number(req.query.upazila_id) : undefined,
      days: Number(req.query.days ?? 60)
    },
    page,
    limit
  );
  ok(res, { items, page, limit, total });
});

export const create = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const event = await service.create({ id: req.user!.id, assignments: scopeOf(req), ip: req.ip }, req.body);
  ok(res, event, 201);
});

export const approve = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const event = await service.decide(
    req.user!.id,
    scopeOf(req),
    Number(req.params.id),
    'approved',
    undefined,
    req.ip
  );
  ok(res, event);
});

export const reject = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const event = await service.decide(
    req.user!.id,
    scopeOf(req),
    Number(req.params.id),
    'rejected',
    req.body?.reason,
    req.ip
  );
  ok(res, event);
});

export const interest = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  await service.markInterest(req.user!.id, Number(req.params.id));
  ok(res, { event_id: Number(req.params.id), interested: true });
});

export const listAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const { items, total } = await service.adminList(
    scopeOf(req),
    {
      status: req.query.status ? String(req.query.status) : undefined,
      days: req.query.days !== undefined ? Number(req.query.days) : undefined
    },
    page,
    limit
  );
  ok(res, { items, page, limit, total });
});
