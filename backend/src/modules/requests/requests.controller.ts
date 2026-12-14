import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import * as svc from './requests.service';

export const create = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.createRequest(req.user!.id, req.body, req.ip ?? null), 201);
});

export const feed = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.listFeed(req.user!.id, req.query as unknown as never));
});

export const detail = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.getRequestDetail(req.user!.id, Number(req.params.id)));
});

export const mine = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  ok(res, await svc.listMine(req.user!.id, page, limit));
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.updateRequest(req.user!.id, Number(req.params.id), req.body, req.ip ?? null));
});

export const fulfill = asyncHandler(async (req: Request, res: Response) => {
  const { donor_ids } = req.body as { donor_ids: number[] };
  ok(res, await svc.fulfillRequest(req.user!.id, Number(req.params.id), donor_ids ?? [], req.ip ?? null));
});

export const close = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.closeRequest(req.user!.id, Number(req.params.id), req.ip ?? null));
});

export const respond = asyncHandler(async (req: Request, res: Response) => {
  const { message } = (req.body ?? {}) as { message?: string };
  ok(res, await svc.respondToRequest(req.user!.id, Number(req.params.id), message, req.ip ?? null), 201);
});

export const cancelRespond = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.cancelResponse(req.user!.id, Number(req.params.id)));
});

export const responders = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.listResponders(req.user!.id, Number(req.params.id)));
});

export const contact = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await svc.revealRequesterContact(req.user!.id, Number(req.params.id)));
});

export const report = asyncHandler(async (req: Request, res: Response) => {
  const { reason, details } = req.body as { reason: string; details?: string };
  ok(res, await svc.reportRequest(req.user!.id, Number(req.params.id), reason, details, req.ip ?? null), 201);
});
