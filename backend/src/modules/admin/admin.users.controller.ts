import { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  getUserDetail,
  listUsers,
  requestUserDeletion,
  suspendUser,
  temporaryPassword,
  unsuspendUser,
  verifyUser
} from './admin.users.service';
import { ok } from '../../utils/response';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const q = req.query as unknown as {
    blood_group?: string;
    status?: string;
    is_verified?: boolean;
    district_id?: number;
    upazila_id?: number;
    union_id?: number;
    q?: string;
    page: number;
    limit: number;
  };
  ok(res, await listUsers(req.user!.id, q));
});

export const detail = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await getUserDetail(req.user!.id, Number(req.params.id), req.ip ?? null));
});

export const verify = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await verifyUser(req.user!.id, Number(req.params.id), req.ip ?? null));
});

export const suspend = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body as { reason: string };
  ok(res, await suspendUser(req.user!.id, Number(req.params.id), reason, req.ip ?? null));
});

export const unsuspend = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await unsuspendUser(req.user!.id, Number(req.params.id), req.ip ?? null));
});

export const requestDelete = asyncHandler(async (req: Request, res: Response) => {
  const { reason } = req.body as { reason: string };
  ok(res, await requestUserDeletion(req.user!.id, Number(req.params.id), reason, req.ip ?? null), 201);
});

export const tempPassword = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await temporaryPassword(req.user!.id, Number(req.params.id), req.ip ?? null));
});
