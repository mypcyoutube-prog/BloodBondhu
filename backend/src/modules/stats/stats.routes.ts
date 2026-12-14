import { Router } from 'express';
import { z } from 'zod';
import { authenticate, optionalAuth } from '../../middleware/auth';
import { requireRole } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { scopeOf } from '../roles/scope.middleware';
import * as service from './stats.service';

const byAreaQuerySchema = z.object({
  level: z.enum(['district', 'upazila', 'union']),
  parent_id: z.coerce.number().int().positive().optional()
});

const timeseriesQuerySchema = z.object({
  metric: z.enum(['requests', 'donations']),
  days: z.coerce.number().int().min(1).max(365).default(30)
});

const statsRouter = Router();
statsRouter.use(authenticate);
statsRouter.use(requireRole('super_admin', 'district_leader', 'district_assistant', 'upazila_mod', 'union_mod'));

statsRouter.get('/stats/overview', asyncHandler(async (req, res) => {
  ok(res, await service.overview(scopeOf(req)));
}));

statsRouter.get('/stats/by-area', validate(byAreaQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const level = req.query.level as 'district' | 'upazila' | 'union';
  const parentId = req.query.parent_id !== undefined ? Number(req.query.parent_id) : undefined;
  ok(res, { items: await service.byArea(scopeOf(req), level, parentId) });
}));

statsRouter.get('/stats/blood-groups', asyncHandler(async (req, res) => {
  ok(res, { items: await service.bloodGroups(scopeOf(req)) });
}));

statsRouter.get('/stats/timeseries', validate(timeseriesQuerySchema, 'query'), asyncHandler(async (req, res) => {
  const metric = req.query.metric as 'requests' | 'donations';
  ok(res, { items: await service.timeseries(scopeOf(req), metric, Number(req.query.days ?? 30)) });
}));

statsRouter.get('/stats/moderators', asyncHandler(async (req, res) => {
  ok(res, { items: await service.moderators(scopeOf(req)) });
}));

const publicStatsRouter = Router();
publicStatsRouter.get('/stats', optionalAuth, asyncHandler(async (_req, res) => {
  ok(res, await service.publicStats());
}));

let appConfigCache: { value: Awaited<ReturnType<typeof service.appConfig>>; at: number } | null = null;
publicStatsRouter.get('/app-config', optionalAuth, asyncHandler(async (_req, res) => {
  const now = Date.now();
  if (!appConfigCache || now - appConfigCache.at > 60_000) {
    appConfigCache = { value: await service.appConfig(), at: now };
  }
  ok(res, appConfigCache.value);
}));

export { statsRouter as adminStatsRoutes, publicStatsRouter as publicStatsRoutes };
