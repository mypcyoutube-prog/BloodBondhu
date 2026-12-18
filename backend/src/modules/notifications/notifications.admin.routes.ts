import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRole } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { writeAudit } from '../audit/audit';
import { adminListQuerySchema, idParamSchema } from './notifications.schema';
import * as service from './notifications.admin.service';

const adminRouter = Router();
// requireRole is applied per route: this router is mounted under /api/v1/admin
// alongside every other admin module and must not restrict their paths.
adminRouter.use(authenticate);
const ownerOnly = requireRole('owner');

adminRouter.get(
  '/notifications',
  ownerOnly,
  validate(adminListQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const q = req.query as { type?: string; days: string; page: string; limit: string };
    const { items, total } = await service.sendLog({
      type: q.type,
      days: Number(q.days),
      page: Number(q.page),
      limit: Number(q.limit)
    });
    ok(res, { items, total, page: Number(q.page), limit: Number(q.limit) });
  })
);

adminRouter.get(
  '/notifications/stats',
  ownerOnly,
  validate(adminListQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const days = Number((req.query as { days?: string }).days ?? 7);
    ok(res, await service.deliveryStats(days));
  })
);

adminRouter.post(
  '/notifications/:id/retry',
  ownerOnly,
  validate(idParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const result = await service.retryPush(Number(req.params.id));
    await writeAudit({
      actorId: req.user!.id,
      action: 'notification.retry',
      targetType: 'notification',
      targetId: Number(req.params.id),
      details: result,
      ip: req.ip ?? null
    });
    ok(res, result);
  })
);

export { adminRouter as notificationsAdminRoutes };
