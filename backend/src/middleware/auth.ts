import jwt from 'jsonwebtoken';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { pool } from '../config/db';
import { RowDataPacket } from 'mysql2/promise';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { AccessTokenPayload } from '../modules/auth/token.service';

function verifyAccess(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as unknown as AccessTokenPayload;
    if (decoded.typ !== 'access') throw new Error('wrong token type');
    return decoded;
  } catch {
    throw new AppError(401, 'invalid_token', 'Access token is missing, invalid or expired');
  }
}

async function loadActiveUser(userId: number): Promise<{ id: number; phone: string; name: string }> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT id, phone, name, status, deleted_at FROM users WHERE id = ? LIMIT 1',
    [userId]
  );
  const user = rows[0];
  if (!user || user.deleted_at !== null) {
    throw new AppError(403, 'account_removed', 'Account has been removed');
  }
  if (user.status === 'suspended') {
    throw new AppError(403, 'account_suspended', 'Account is suspended');
  }
  if (user.status !== 'active') {
    throw new AppError(403, 'account_unavailable', 'Account is not active');
  }
  return { id: user.id, phone: user.phone, name: user.name };
}

export const authenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new AppError(401, 'unauthorized', 'Missing bearer token');
  }
  const payload = verifyAccess(header.slice('Bearer '.length));
  req.user = await loadActiveUser(payload.sub);
  req.roles = payload.roles ?? [];
  next();
});

export const optionalAuth = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next();
    return;
  }
  try {
    const payload = verifyAccess(header.slice('Bearer '.length));
    req.user = await loadActiveUser(payload.sub);
    req.roles = payload.roles ?? [];
  } catch {
    // Treat invalid tokens as anonymous; endpoints decide what public data to show.
  }
  next();
});
