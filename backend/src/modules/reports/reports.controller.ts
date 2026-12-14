import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { scopeOf } from '../roles/scope.middleware';
import * as service from './reports.service';

export const list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const status = String(req.query.status ?? 'pending');
  const { items, total } = await service.listReports(scopeOf(req), status, page, limit);
  ok(res, { items, page, limit, total });
});

export const review = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const report = await service.reviewReport(
    req.user!.id,
    scopeOf(req),
    Number(req.params.id),
    req.body.action,
    req.body.note,
    req.ip
  );
  ok(res, report);
});

export const reportUser = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const report = await service.reportUser(
    req.user!.id,
    Number(req.params.id),
    req.body.reason,
    req.body.details
  );
  ok(res, report, 201);
});

export const reportHospital = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const report = await service.reportHospital(
    req.user!.id,
    Number(req.params.id),
    req.body.reason,
    req.body.details
  );
  ok(res, report, 201);
});
