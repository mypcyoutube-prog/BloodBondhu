import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { pool } from './config/db';
import { generalLimiter } from './middleware/rateLimit';
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { asyncHandler } from './utils/asyncHandler';
import { ok } from './utils/response';
import authRoutes from './modules/auth/auth.routes';
import rolesRoutes from './modules/roles/roles.routes';

export function buildApp(): express.Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
      credentials: true
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  if (env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
  }
  if (env.NODE_ENV !== 'test') {
    app.use('/api', generalLimiter);
  }

  app.get(
    '/api/v1/health',
    asyncHandler(async (_req, res) => {
      await pool.query('SELECT 1');
      ok(res, { status: 'ok', db: 'ok', time: new Date().toISOString() });
    })
  );

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1', rolesRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
