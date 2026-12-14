import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { env } from '../../config/env';
import { AppError } from '../../utils/AppError';

export interface PhotoStorage {
  save(buffer: Buffer, originalName: string): Promise<string>;
  deleteIfOwned(url: string | null): Promise<void>;
}

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

function uploadsRoot(): string {
  return path.resolve(env.UPLOAD_DIR);
}

function publicUrl(filename: string): string {
  const base = env.PUBLIC_BASE_URL.replace(/\/$/, '');
  return `${base}/uploads/${filename}`;
}

class LocalDiskStorage implements PhotoStorage {
  async save(buffer: Buffer, originalName: string): Promise<string> {
    const ext = path.extname(originalName).toLowerCase() === '.png' ? '.png' : '.jpg';
    const filename = `u-${Date.now()}-${Math.random().toString(36).slice(2, 10)}${ext}`;
    const root = uploadsRoot();
    await fs.promises.mkdir(root, { recursive: true });
    const pipeline = sharp(buffer).resize(512, 512, { fit: 'cover' });
    const resized =
      ext === '.png' ? await pipeline.png({ quality: 82 }).toBuffer() : await pipeline.jpeg({ quality: 82 }).toBuffer();
    await fs.promises.writeFile(path.join(root, filename), resized);
    return publicUrl(filename);
  }

  async deleteIfOwned(url: string | null): Promise<void> {
    if (!url) return;
    const marker = '/uploads/';
    const idx = url.lastIndexOf(marker);
    if (idx === -1) return;
    const filename = url.slice(idx + marker.length).split('?')[0];
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return;
    const full = path.join(uploadsRoot(), filename);
    if (!full.startsWith(uploadsRoot())) return;
    await fs.promises.unlink(full).catch(() => undefined);
  }
}

export const photoStorage: PhotoStorage = new LocalDiskStorage();

export function assertValidImage(mimetype: string | undefined, size: number): void {
  if (!mimetype || !ALLOWED_MIME.includes(mimetype)) {
    throw new AppError(422, 'invalid_file', 'Only jpg, png or webp images are allowed');
  }
  if (size > MAX_BYTES) {
    throw new AppError(422, 'file_too_large', 'Image must be 2 MB or smaller');
  }
}
