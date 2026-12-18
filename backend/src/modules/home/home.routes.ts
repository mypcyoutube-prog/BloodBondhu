import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { authenticate, optionalAuth } from '../../middleware/auth';
import { requireRole } from '../roles/scope.middleware';
import { validate } from '../../middleware/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { writeAudit } from '../audit/audit';
import * as ctrl from './home.controller';
import * as service from './home.service';
import {
  bannerListQuerySchema,
  bannerPatchSchema,
  bannerUpsertSchema,
  featuredDonorSchema
} from './home.schema';

const idParam = z.object({ id: z.coerce.number().int().positive() });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const publicRouter = Router();
publicRouter.use(optionalAuth);
publicRouter.get(
  '/banners',
  asyncHandler(async (_req, res) => {
    ok(res, { items: await service.listBanners(false) });
  })
);
publicRouter.get(
  '/featured-donors',
  asyncHandler(async (_req, res) => {
    ok(res, { items: await service.listFeaturedDonors(10) });
  })
);

const adminRouter = Router();
// requireRole is applied per route: this router is mounted under /api/v1/admin
// alongside every other admin module and must not restrict their paths.
adminRouter.use(authenticate);
const ownerOnly = requireRole('owner');

adminRouter.get(
  '/banners',
  ownerOnly,
  validate(bannerListQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    ok(res, { items: await service.listBanners(req.query.include_inactive === 'true') });
  })
);
adminRouter.post(
  '/banners',
  ownerOnly,
  validate(bannerUpsertSchema),
  asyncHandler(async (req, res) => {
    ok(res, await service.createBanner(req.body as Record<string, unknown>));
  })
);
adminRouter.post(
  '/banners/image',
  ownerOnly,
  upload.single('image'),
  ctrl.uploadImage
);

adminRouter.patch(
  '/banners/:id',
  ownerOnly,
  validate(idParam, 'params'),
  validate(bannerPatchSchema),
  asyncHandler(async (req, res) => {
    ok(res, await service.updateBanner(Number(req.params.id), req.body as Record<string, unknown>));
  })
);
adminRouter.delete(
  '/banners/:id',
  ownerOnly,
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    await service.deleteBanner(Number(req.params.id));
    await writeAudit({
      actorId: req.user!.id,
      action: 'banner.deleted',
      targetType: 'banner',
      targetId: Number(req.params.id),
      details: null,
      ip: req.ip ?? null
    });
    ok(res, { deleted: true });
  })
);

adminRouter.get(
  '/featured-donors',
  ownerOnly,
  asyncHandler(async (_req, res) => {
    ok(res, { items: await service.listFeaturedDonors(50) });
  })
);
adminRouter.post(
  '/featured-donors',
  ownerOnly,
  validate(featuredDonorSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as { user_id: number; sort_order?: number };
    await service.pinFeaturedDonor(body.user_id, req.user!.id, body.sort_order ?? 0);
    await writeAudit({
      actorId: req.user!.id,
      action: 'donor.featured',
      targetType: 'user',
      targetId: body.user_id,
      details: null,
      ip: req.ip ?? null
    });
    ok(res, { pinned: true });
  })
);
adminRouter.delete(
  '/featured-donors/:userId',
  ownerOnly,
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    await service.unpinFeaturedDonor(Number(req.params.userId));
    await writeAudit({
      actorId: req.user!.id,
      action: 'donor.unfeatured',
      targetType: 'user',
      targetId: Number(req.params.userId),
      details: null,
      ip: req.ip ?? null
    });
    ok(res, { unpinned: true });
  })
);

export { publicRouter as homePublicRoutes, adminRouter as homeAdminRoutes };
