import { Request, Response } from 'express';
import { pool } from '../../config/db';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { writeAudit } from '../audit/audit';
import {
  cancelAccountDeletion,
  deactivateSelf,
  findSelfUser,
  reactivateSelf,
  getPublicUser,
  listMyDonations,
  myBadges,
  requestAccountDeletion,
  sendDeletionOtp,
  toPublicCard,
  updateProfile
} from './users.service';
import { assertValidImage, photoStorage } from './photo.service';

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await findSelfUser(req.user!.id));
});

export const patchMe = asyncHandler(async (req: Request, res: Response) => {
  const updated = await updateProfile(req.user!.id, req.body as Record<string, unknown>);
  await writeAudit({
    actorId: req.user!.id,
    action: 'user.profile_updated',
    targetType: 'user',
    targetId: req.user!.id,
    details: { fields: Object.keys(req.body as Record<string, unknown>) },
    ip: req.ip ?? null
  });
  ok(res, updated);
});

export const patchAvailability = asyncHandler(async (req: Request, res: Response) => {
  const { is_available } = req.body as { is_available: boolean };
  await poolUpdate(req.user!.id, { is_available: is_available ? 1 : 0 });
  ok(res, { is_available });
});

export const patchLastDonation = asyncHandler(async (req: Request, res: Response) => {
  const { date, volume_ml } = req.body as { date: string; volume_ml?: number | null };
  if (new Date(date) > new Date(new Date().toDateString())) {
    res.status(422).json({
      success: false,
      error: { code: 'invalid_date', message: 'Last donation date cannot be in the future' }
    });
    return;
  }
  await poolUpdate(req.user!.id, { last_donation_date: date, last_donation_volume_ml: volume_ml ?? null });
  ok(res, { last_donation_date: date, last_donation_volume_ml: volume_ml ?? null });
});

function poolUpdate(userId: number, fields: Record<string, unknown>): Promise<unknown> {
  const columns = Object.keys(fields);
  const sets = columns.map((c) => `\`${c}\` = ?`).join(', ');
  return pool.execute(`UPDATE users SET ${sets} WHERE id = ?`, [...columns.map((c) => fields[c]), userId] as any[]);
}

export const deleteMe = asyncHandler(async (req: Request, res: Response) => {
  const { reason, password, otp } = (req.body ?? {}) as {
    reason?: string;
    password?: string;
    otp?: string;
  };
  const result = await requestAccountDeletion(req.user!.id, reason, password, otp);
  ok(res, result);
});

// Confirmation code for accounts without a password (OTP-login accounts).
export const deletionOtp = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await sendDeletionOtp(req.user!.id));
});

// Login stays possible during the 30-day window; this cancels the pending
// deletion and restores availability.
export const deleteCancel = asyncHandler(async (req: Request, res: Response) => {
  await cancelAccountDeletion(req.user!.id);
  await writeAudit({
    actorId: req.user!.id,
    action: 'user.deletion_cancelled',
    targetType: 'user',
    targetId: req.user!.id,
    details: {},
    ip: req.ip ?? null
  });
  ok(res, { cancelled: true });
});

// Screen 16: temporary self-deactivation. Sessions are revoked; login
// reactivates the account automatically.
export const deactivateMe = asyncHandler(async (req: Request, res: Response) => {
  await deactivateSelf(req.user!.id);
  await writeAudit({
    actorId: req.user!.id,
    action: 'user.deactivated',
    targetType: 'user',
    targetId: req.user!.id,
    details: {},
    ip: req.ip ?? null
  });
  ok(res, { status: 'inactive' });
});

export const reactivateMe = asyncHandler(async (req: Request, res: Response) => {
  const reactivated = await reactivateSelf(req.user!.id);
  await poolUpdate(req.user!.id, { is_available: 1 });
  ok(res, { status: 'active', reactivated });
});

export const myDonations = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  ok(res, await listMyDonations(req.user!.id, page, limit));
});

export const myBadgesHandler = asyncHandler(async (req: Request, res: Response) => {
  ok(res, await myBadges(req.user!.id));
});

export const getPublicUserHandler = asyncHandler(async (req: Request, res: Response) => {
  const row = await getPublicUser(Number(req.params.id));
  ok(res, toPublicCard(row));
});

export const uploadPhoto = asyncHandler(async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) {
    res.status(422).json({
      success: false,
      error: { code: 'file_required', message: 'Attach an image file in the photo field' }
    });
    return;
  }
  assertValidImage(file.mimetype, file.size);

  const self = await findSelfUser(req.user!.id);
  const oldUrl = self.photo_url;
  const url = await photoStorage.save(file.buffer, file.originalname);
  await poolUpdate(req.user!.id, { photo_url: url });
  await photoStorage.deleteIfOwned(oldUrl);

  await writeAudit({
    actorId: req.user!.id,
    action: 'user.photo_updated',
    targetType: 'user',
    targetId: req.user!.id,
    details: {},
    ip: req.ip ?? null
  });

  ok(res, { photo_url: url });
});
