import { Response } from 'express';

export function ok(res: Response, data: unknown, status = 200, meta?: unknown): void {
  const body: Record<string, unknown> = { success: true, data };
  if (meta !== undefined) body.meta = meta;
  res.status(status).json(body);
}
