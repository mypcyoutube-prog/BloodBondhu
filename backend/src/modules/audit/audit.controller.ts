import { Request, Response } from 'express';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { scopeOf } from '../roles/scope.middleware';
import * as service from './audit.service';

export const list = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const { items, total } = await service.listLogs(
    scopeOf(req),
    req.user!.id,
    {
      actor_id: req.query.actor_id !== undefined ? Number(req.query.actor_id) : undefined,
      action: req.query.action as string | undefined,
      target_type: req.query.target_type as string | undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined
    },
    page,
    limit
  );
  ok(res, { items, page, limit, total });
});

export const exportCsv = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { items } = await service.listLogs(
    scopeOf(req),
    req.user!.id,
    {
      actor_id: req.query.actor_id !== undefined ? Number(req.query.actor_id) : undefined,
      action: req.query.action as string | undefined,
      target_type: req.query.target_type as string | undefined,
      from: req.query.from as string | undefined,
      to: req.query.to as string | undefined
    },
    1,
    5000
  );
  const header = 'id,created_at,actor_id,actor_type,action,target_type,target_id,ip';
  const lines = items.map((l) =>
    [l.id, l.created_at, l.actor_id ?? '', l.actor_type, l.action, l.target_type ?? '', l.target_id ?? '', l.ip ?? '']
      .map((v) => `"${String(v).replaceAll('"', '""')}"`)
      .join(',')
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="audit-logs.csv"');
  res.send([header, ...lines].join('\n'));
});
