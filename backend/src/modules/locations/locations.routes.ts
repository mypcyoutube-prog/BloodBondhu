import { Router } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { validate } from '../../middleware/validate';
import { z } from 'zod';
import { ok } from '../../utils/response';
import { AppError } from '../../utils/AppError';
import { listDistricts, listUpazilas, listUnions, searchLocations } from './locations.service';

const router = Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'public, max-age=86400');
  next();
});

const idParam = z.object({ id: z.coerce.number().int().positive() });
const searchQuery = z.object({ q: z.string().trim().min(1).max(80), limit: z.coerce.number().int().min(1).max(50).default(20) });

router.get(
  '/districts',
  asyncHandler(async (_req, res) => {
    ok(res, { items: await listDistricts() });
  })
);

router.get(
  '/districts/:id/upazilas',
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    const rows = await listUpazilas(Number(req.params.id));
    if (rows.length === 0) throw new AppError(404, 'not_found', 'District does not exist');
    ok(res, { items: rows });
  })
);

router.get(
  '/upazilas/:id/unions',
  validate(idParam, 'params'),
  asyncHandler(async (req, res) => {
    const rows = await listUnions(Number(req.params.id));
    if (rows.length === 0) throw new AppError(404, 'not_found', 'Upazila does not exist');
    ok(res, { items: rows });
  })
);

router.get(
  '/search',
  validate(searchQuery, 'query'),
  asyncHandler(async (req, res) => {
    const { q, limit } = req.query as unknown as { q: string; limit: number };
    ok(res, { items: await searchLocations(q, limit) });
  })
);

export default router;
