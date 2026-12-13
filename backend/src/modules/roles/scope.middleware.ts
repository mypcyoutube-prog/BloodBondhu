import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  canAccessLocation,
  getActiveAssignments,
  hasAnyAccess,
  resolveScopeChain
} from './scope.service';
import { Assignment, ScopeLocation } from './roles.constants';

export const requireRole =
  (...roles: string[]) =>
  asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError(401, 'unauthorized', 'Authentication required');
    }
    // Always re-read active assignments from the DB; JWT roles are only a hint.
    const assignments = await getActiveAssignments(req.user.id);
    req.assignments = assignments;
    if (!assignments.some((a) => roles.includes(a.role))) {
      throw new AppError(403, 'FORBIDDEN_ROLE', 'You do not have permission for this action');
    }
    next();
  });

export const requireSuperAdmin = requireRole('super_admin');

export const requireScope =
  (getLocation: (req: Request) => Partial<ScopeLocation>) =>
  asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      throw new AppError(401, 'unauthorized', 'Authentication required');
    }
    const assignments = await getActiveAssignments(req.user.id);
    req.assignments = assignments;
    const item = resolveScopeChain(getLocation(req));
    if (!hasAnyAccess(assignments, item)) {
      throw new AppError(403, 'OUT_OF_SCOPE', 'This item is outside your moderation scope');
    }
    next();
  });

export function scopeOf(req: Request): Assignment[] {
  return req.assignments ?? [];
}
