import { Request, Response } from 'express';
import { ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/asyncHandler';
import { writeAudit } from '../audit/audit';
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

// Screen 12/14 admin control: force a donor's availability on/off.
export const setAvailability = asyncHandler(async (req: Request, res: Response) => {
  const { is_available } = req.body as { is_available: boolean };
  const id = Number(req.params.id);
  const [result] = await pool.execute<ResultSetHeader>(
    'UPDATE users SET is_available = ? WHERE id = ? AND deleted_at IS NULL',
    [is_available ? 1 : 0, id]
  );
  if (result.affectedRows === 0) throw new AppError(404, 'user_not_found', 'User not found');
  await writeAudit({
    actorId: req.user!.id,
    action: 'user.availability_overridden',
    targetType: 'user',
    targetId: id,
    details: { is_available },
    ip: req.ip ?? null
  });
  ok(res, { id, is_available });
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
