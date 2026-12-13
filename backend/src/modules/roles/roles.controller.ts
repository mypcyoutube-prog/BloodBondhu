import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import * as rolesService from './roles.service';
import { proposeAssignmentSchema } from './roles.schema';
import { AppError } from '../../utils/AppError';

export const propose = asyncHandler(async (req: Request, res: Response) => {
  const input = proposeAssignmentSchema.parse(req.body);
  const result = await rolesService.propose(req.user!.id, input, req.ip);
  ok(res, result, 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const result = await rolesService.listAssignments(req.user!.id, {
    status: req.query.status as string | undefined,
    role: req.query.role as string | undefined,
    page: Number(req.query.page ?? 1),
    limit: Math.min(Number(req.query.limit ?? 20), 100)
  });
  ok(res, result);
});

export const pending = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Math.min(Number(req.query.limit ?? 20), 100);
  const result = await rolesService.listPending(page, limit);
  ok(res, result);
});

export const approve = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(422, 'validation_error', 'Invalid assignment id');
  const result = await rolesService.approve(req.user!.id, id, req.ip);
  ok(res, result);
});

export const reject = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(422, 'validation_error', 'Invalid assignment id');
  const { reason } = req.body as { reason: string };
  const result = await rolesService.reject(req.user!.id, id, reason, req.ip);
  ok(res, result);
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(422, 'validation_error', 'Invalid assignment id');
  const { reason } = req.body as { reason: string };
  const result = await rolesService.remove(req.user!.id, id, reason, req.ip);
  ok(res, result);
});

export const searchCandidates = asyncHandler(async (req: Request, res: Response) => {
  const q = String(req.query.q ?? '');
  const page = Number(req.query.page ?? 1);
  const limit = Math.min(Number(req.query.limit ?? 20), 50);
  const result = await rolesService.searchCandidates(req.user!.id, q, page, limit);
  ok(res, result);
});

export const myRoles = asyncHandler(async (req: Request, res: Response) => {
  const result = await rolesService.myRoles(req.user!.id);
  ok(res, result);
});
