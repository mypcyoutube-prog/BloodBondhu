import { Request, Response } from 'express';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { assertValidImage, photoStorage } from '../users/photo.service';

export const uploadImage = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const file = req.file;
  if (!file) {
    throw new AppError(422, 'file_required', 'Attach an image file in the image field');
  }
  assertValidImage(file.mimetype, file.size);
  const url = await photoStorage.save(file.buffer, file.originalname);
  ok(res, { image_url: url });
});
