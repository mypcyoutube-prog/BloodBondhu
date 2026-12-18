import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import path from 'path';
import { env } from './config/env';
import { pool } from './config/db';
import { generalLimiter } from './middleware/rateLimit';
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { asyncHandler } from './utils/asyncHandler';
import { ok } from './utils/response';
import authRoutes from './modules/auth/auth.routes';
import rolesRoutes from './modules/roles/roles.routes';
import locationsRoutes from './modules/locations/locations.routes';
import usersRoutes from './modules/users/users.routes';
import donorsRoutes from './modules/donors/donors.routes';
import donationsRoutes from './modules/donations/donations.routes';
import adminUsersRoutes from './modules/admin/admin.users.routes';
import requestsRoutes from './modules/requests/requests.routes';
import moderationRoutes from './modules/requests/moderation.routes';
import notificationsRoutes from './modules/notifications/notifications.routes';
import { notificationsAdminRoutes } from './modules/notifications/notifications.admin.routes';
import broadcastsRoutes from './modules/broadcasts/broadcasts.routes';
import reportsRoutes from './modules/reports/reports.routes';
import { userReportRoutes, hospitalReportRoutes } from './modules/reports/reports.routes';
import auditRoutes from './modules/audit/audit.routes';
import { hospitalsPublicRoutes, hospitalsAdminRoutes } from './modules/hospitals/hospitals.routes';
import { eventsPublicRoutes, eventsAdminRoutes } from './modules/events/events.routes';
import {
  noticesUserRoutes,
  noticesAdminRoutes,
  noticesPublicRoutes
} from './modules/notices/notices.routes';
import { adminStatsRoutes, publicStatsRoutes } from './modules/stats/stats.routes';
import settingsRoutes from './modules/settings/settings.routes';
import publicRoutes from './modules/public/public.routes';
import { homePublicRoutes, homeAdminRoutes } from './modules/home/home.routes';

export function buildApp(): express.Express {
  const app = express();

  // Behind Nginx / Cloudflare, TRUST_PROXY makes req.ip the real client IP
  // (rate limiters and audit logs depend on it). See docs/env-matrix.md.
  if (env.TRUST_PROXY) {
    app.set('trust proxy', env.TRUST_PROXY);
  }

  app.use(helmet());
  const allowedOrigins = env.CORS_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        if (
          env.NODE_ENV !== 'production' &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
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
  app.use('/api/v1/locations', locationsRoutes);
  app.use('/api/v1/users', usersRoutes);
  app.use('/api/v1/donors', donorsRoutes);
  app.use('/api/v1/donations', donationsRoutes);
  app.use('/api/v1/admin', adminUsersRoutes);
  app.use('/api/v1/requests', requestsRoutes);
  app.use('/api/v1/admin', moderationRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);
  app.use('/api/v1/admin', notificationsAdminRoutes);
  app.use('/api/v1/admin', broadcastsRoutes);
  app.use('/api/v1/admin', reportsRoutes);
  app.use('/api/v1/users', userReportRoutes);
  app.use('/api/v1/admin', auditRoutes);
  app.use('/api/v1/hospitals', hospitalsPublicRoutes);
  app.use('/api/v1/hospitals', hospitalReportRoutes);
  app.use('/api/v1/admin', hospitalsAdminRoutes);
  app.use('/api/v1/events', eventsPublicRoutes);
  app.use('/api/v1', noticesUserRoutes);
  app.use('/api/v1/admin', noticesAdminRoutes);
  app.use('/api/v1/admin', eventsAdminRoutes);
  app.use('/api/v1/admin', adminStatsRoutes);
  app.use('/api/v1/admin', settingsRoutes);
  app.use('/api/v1/public', publicStatsRoutes);
  app.use('/api/v1/public', noticesPublicRoutes);
  app.use('/api/v1/public', publicRoutes);
  app.use('/api/v1/public', homePublicRoutes);
  app.use('/api/v1/admin', homeAdminRoutes);

  if (env.NODE_ENV !== 'test') {
    app.use(
      '/uploads',
      express.static(path.resolve(env.UPLOAD_DIR), { maxAge: '7d', fallthrough: false })
    );
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
