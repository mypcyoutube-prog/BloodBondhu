import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import * as svc from './moderation.service';

export const list = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.listAdminRequests(req.user!.id, req.query as unknown as never));
});

export const hide = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body as { reason: string };
  ok(res, await svc.hideRequest(req.user!.id, Number(req.params.id), reason, req.ip ?? null));
});

export const restore = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.restoreRequest(req.user!.id, Number(req.params.id), req.ip ?? null));
});

export const createDeleteRequest = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body as { reason: string };
  ok(res, await svc.createDeleteRequest(req.user!.id, Number(req.params.id), reason, req.ip ?? null), 201);
});

export const listDeleteRequests = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  ok(res, await svc.listDeleteRequests(req.user!.id, page, limit));
});

export const approveDeleteRequest = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.approveDeleteRequest(req.user!.id, Number(req.params.id), req.ip ?? null));
});

export const rejectDeleteRequest = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body as { reason: string };
  ok(res, await svc.rejectDeleteRequest(req.user!.id, Number(req.params.id), reason, req.ip ?? null));
});

export const purge = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.purgeRequest(req.user!.id, Number(req.params.id), req.ip ?? null));
});
